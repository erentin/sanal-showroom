// Yerel danışman: katalog üzerinde kural ve arama tabanlı çalışır. Bir dil modeli DEĞİLDİR;
// tanıdığı kalıpların dışındaki soruları yanıtlayamaz ve bunu açıkça söyler.
// Sunucuda bir LLM anahtarı tanımlıysa (api/assistant.ts) aynı arayüz üzerinden o kullanılır.
import { formatPrice } from '../format';
import { ZONES } from '../showroom/plan';
import type { Catalog, Collection, Product, StaffId } from '../types';
import { type ClientAction, compareProducts, type Comparison, findByName, norm, recommendProducts, searchProducts, type SearchQuery } from './tools';

export interface Reply {
  text: string;
  /** Kart olarak gösterilecek ürünler */
  products?: string[];
  comparison?: Comparison;
  /** Kullanıcının tıklayarak çalıştıracağı eylemler */
  actions?: { label: string; action: ClientAction }[];
  /** Hemen çalıştırılacak eylemler (yalnızca gezinme gibi geri alınabilir olanlar) */
  run?: ClientAction[];
  suggestions?: string[];
}

export interface Context {
  catalog: Catalog;
  persona: StaffId;
  selectedProductId: string | null;
  collection: Collection | null;
  /** Koleksiyon kalemlerinin güncel birim fiyatları (yapılandırma farkı dahil) */
  collectionTotal: number;
}

const ZONE_WORDS: [string, RegExp][] = [
  ['yatak', /yatak|bedroom|karyola/],
  ['yemek', /yemek|dining|bistro|\bbar\b|mutfak/],
  ['ofis', /ofis|office|calisma/],
  ['aydinlatma', /aydinlatma|lighting|lamba|aksesuar|accessor/],
  ['studyo', /malzeme|material|studyo|studio|numune|konfigur/],
  ['danisma', /danisma|consult|lounge|teklif alan/],
  ['yeni', /yeni koleksiyon|podyum|velvet|kadife seri/],
  ['galeri', /nef|galeri|heykel/],
  ['giris', /giris|resepsiyon|karsilama|bekleme/],
  ['salon', /salon|living|oturma odasi|oturma grubu/],
];

const CATEGORY_WORDS: [string, RegExp, string?][] = [
  ['oturma', /kanepe|koltuk|berjer|sedir|\bpuf\b|minder|sandalye|tabure|divan/],
  ['masa', /sehpa|\bmasa|dresuar|konsol masa/],
  ['depolama', /dolap|konsol|kitaplik|\braf|sifonyer|bufe|gardirop|vitrin|cekmece/],
  ['yatak', /karyola|\byatak\b|komodin|divan/],
  ['aydinlatma', /lamba|avize|sarkit|aydinlatma|fener|abajur/],
  ['aksesuar', /vazo|heykel|bust|biblo|ayna|aksesuar|saat|satranc|kase|paravan|\bobje/],
];

/** Ad içinde aranacak tür sözcükleri (kategori içinde daraltma) */
const TYPE_WORDS = ['kanepe', 'koltuk', 'berjer', 'sedir', 'puf', 'minder', 'sandalye', 'tabure', 'divan', 'sehpa', 'masa', 'dresuar', 'konsol', 'dolap', 'kitaplik', 'raf', 'sifonyer', 'bufe', 'gardirop', 'karyola', 'komodin', 'lamba', 'avize', 'sarkit', 'fener', 'vazo', 'heykel', 'bust', 'biblo', 'ayna', 'saat', 'satranc', 'kase', 'paravan'];
const ATTR_WORDS = ['krem', 'bej', 'beyaz', 'siyah', 'lacivert', 'mavi', 'yesil', 'gri', 'kahve', 'kiremit', 'pudra', 'sampanya', 'turkuaz', 'deri', 'kadife', 'keten', 'ipek', 'rattan', 'hasir', 'mermer', 'pirinc', 'krom', 'celik', 'metal', 'mese', 'ceviz', 'maun', 'masif', 'ahsap', 'lake', 'seramik', 'bronz', 'porselen', 'kristal', 'cam'];
const STYLE_WORDS: [string, RegExp][] = [
  ['Modern Loft', /modern|loft|endustriyel|minimal|cagdas/],
  ['Klasik Salon', /klasik|oymali|fransiz|louis/],
  ['Doğu Mirası', /dogu|cin|oryantal|uzak dogu|asya/],
  ['Velvet', /velvet|kadife/],
  ['Dining', /yemek odasi|dining/],
  ['Bedroom', /yatak odasi|bedroom/],
  ['Home Office', /ofis|calisma odasi/],
];

function budget(t: string): number | undefined {
  // "20 bin TL altı", "15.000 lira", "bütçem 30000", "25k"
  const m = t.match(/(\d{1,3}(?:[.\s]\d{3})+|\d+(?:[.,]\d+)?)\s*(bin|k\b)?\s*(tl|lira|₺)?/);
  if (!m || !/(alti|altinda|kadar|gecme|butce|en fazla|maksimum|\btl\b|lira|bin|\dk\b)/.test(t)) return undefined;
  let n = Number(m[1].replace(/[.\s]/g, '').replace(',', '.'));
  if (m[2]) n *= 1000;
  return n >= 500 ? n : undefined;
}

const zoneName = (id: string) => ZONES.find((z) => z.id === id)?.name ?? id;
const list = (items: Product[]) => items.map((p) => `${p.name} (${formatPrice(p.price, p.currency)})`).join(', ');

const INTRO: Record<StaffId, { text: string; suggestions: string[] }> = {
  deniz: { text: 'FORMA’ya hoş geldiniz. Sizi bir bölüme götürebilir, rehberli turu başlatabilir ya da aradığınız ürünü katalogda bulabilirim.', suggestions: ['Rehberli turu başlat', 'Beni yatak odası bölümüne götür', 'Modern bir salon oluşturmak istiyorum', 'Kontrolleri anlat'] },
  selin: { text: 'Merhaba, ben Selin. Seçtiğiniz ürünün malzeme seçeneklerini gösterebilir, ona uygun parçalar önerebilirim.', suggestions: ['Bu ürünün hangi seçenekleri var?', 'Bu ürüne uygun sehpa öner', 'Kadife koltuk göster', 'Hangi ürünlerin malzemesi değiştirilebilir?'] },
  mert: { text: 'Hoş geldiniz, ben Mert. Koleksiyonunuzu gözden geçirebilir, toplamı hesaplayabilir ve teklif talebinizi hazırlayabilirim.', suggestions: ['Koleksiyonumu göster', 'Seçtiğim ürünlerin toplam fiyatı nedir?', 'Bu ürünler için teklif almak istiyorum', '20 bin TL altı sehpa göster'] },
};

export const intro = (persona: StaffId): Reply => ({ text: INTRO[persona].text, suggestions: INTRO[persona].suggestions });

export function respond(input: string, ctx: Context): Reply {
  const { catalog } = ctx;
  const t = norm(input);
  const selected = ctx.selectedProductId ? catalog.products.find((p) => p.id === ctx.selectedProductId) ?? null : null;
  const named = findByName(catalog, input);
  const subject = named[0] ?? (/\bbu\b|\bbunu\b|\bbuna\b|secili|sectigim urun/.test(t) ? selected : null);
  const max = budget(t);

  if (/^(merhaba|selam|iyi gunler|gunaydin|hey)\b/.test(t) && t.split(' ').length <= 3) return intro(ctx.persona);
  if (/kontrol|nasil gez|nasil kullan|tuslar/.test(t)) return { text: 'Etrafa bakmak için sürükleyin. Yürümek için zemine tıklayın ya da W A S D tuşlarını kullanın; telefonda sol alttaki kumanda kolunu kullanabilirsiniz. Bir mobilyaya tıklayınca bilgileri açılır. Sol alttaki mini haritadan bölümlere geçebilirsiniz.', suggestions: ['Rehberli turu başlat'] };
  if (/\bstok|teslim|kargo|indirim|kampanya|taksit|garanti/.test(t)) return { text: 'Stok, teslimat, kampanya ve ödeme koşulları katalogda tutulmuyor; bu yüzden bu konuda bilgi veremem. Teklif talebi oluşturursanız bu soruları notunuza ekleyebilirsiniz.', actions: [{ label: 'Teklif talebi hazırla', action: { tool: 'prepareQuoteRequest' } }] };

  // ---- rehberli tur
  if (/\btur\b|gezdir|rehber/.test(t)) return { text: 'Rehberli turu başlatıyorum. Sekiz durakta showroom’un bütün bölümlerini gezeceğiz; istediğiniz an durdurabilir ya da kendi başınıza devam edebilirsiniz.', run: [{ tool: 'startTour' }] };

  // ---- teklif
  if (/teklif/.test(t)) {
    if (!ctx.collection?.items.length) return { text: 'Teklif talebi koleksiyonunuzdaki ürünler üzerinden hazırlanır; koleksiyonunuz şu an boş. Bir ürünü seçip “Koleksiyona ekle” dedikten sonra talebi birlikte oluşturabiliriz.', suggestions: ['Modern bir salon oluşturmak istiyorum'] };
    return { text: `“${ctx.collection.name}” koleksiyonunuzdaki ${ctx.collection.items.length} kalem için talep formunu açabilirim. Göndermeden önce ürünleri ve iletişim bilgilerinizi gözden geçirip onaylayacaksınız.`, actions: [{ label: 'Teklif formunu aç', action: { tool: 'prepareQuoteRequest' } }] };
  }

  // ---- koleksiyon toplamı / gösterimi
  if (/toplam|tutar|ne kadar tut|kac para ed/.test(t)) {
    if (!ctx.collection?.items.length) return { text: 'Koleksiyonunuz boş olduğu için hesaplanacak bir toplam yok.' };
    const lines = ctx.collection.items.map((i) => `${i.qty} × ${catalog.products.find((p) => p.id === i.product_id)?.name ?? i.product_id}`).join(', ');
    return { text: `“${ctx.collection.name}”: ${lines}. Liste fiyatlarıyla toplam ${formatPrice(ctx.collectionTotal)}. Bu tutar tahminidir; kesin fiyat teklifle belirlenir.`, actions: [{ label: 'Koleksiyonu aç', action: { tool: 'showCollection' } }, { label: 'Teklif talebi hazırla', action: { tool: 'prepareQuoteRequest' } }] };
  }
  if (/koleksiyon/.test(t) && /goster|ac\b|bak|listele|neler var/.test(t)) return { text: ctx.collection?.items.length ? `“${ctx.collection.name}” koleksiyonunuzu açıyorum.` : 'Koleksiyonunuz henüz boş. Panelden yeni koleksiyonlar da oluşturabilirsiniz.', run: [{ tool: 'showCollection' }] };

  // ---- koleksiyona ekleme
  if (/ekle/.test(t) && /koleksiyon|listeme|begendik/.test(t)) {
    const p = named[0] ?? selected;
    if (!p) return { text: 'Hangi ürünü eklememi istersiniz? Showroom’da bir ürünü seçin ya da adını yazın.' };
    return { text: `${p.name} ürününü koleksiyonunuza ekleyebilirim.`, products: [p.id], actions: [{ label: `${p.name} ekle`, action: { tool: 'addToCollection', productId: p.id } }] };
  }

  // ---- karşılaştırma
  if (/karsilastir|farki|fark ne|hangisi/.test(t)) {
    const pair = named.length >= 2 ? [named[0], named[1]] : named.length === 1 && selected && selected.id !== named[0].id ? [selected, named[0]] : null;
    if (!pair) return { text: 'Karşılaştırma için iki ürün adı yazın (örneğin “Vela ile Chester’ı karşılaştır”) ya da bir ürün seçiliyken diğerinin adını söyleyin.' };
    const comparison = compareProducts(catalog, pair[0].id, pair[1].id)!;
    return { text: `${pair[0].name} ile ${pair[1].name} karşılaştırması:`, comparison, products: [pair[0].id, pair[1].id] };
  }

  // ---- seçili / adı geçen ürünün seçenekleri
  if (subject && /secenek|versiyon|renk|kumas|ayak|malzeme|degistir|konfigur|var mi/.test(t) && !/oner|uygun|yakis/.test(t)) {
    if (!subject.material_zones.length) return { text: `${subject.name} tek malzeme seçeneğiyle sunuluyor (${subject.material}). Bu modelde ayrı ayrı değiştirilebilen bir bölge yok.`, products: [subject.id] };
    // İstenen seçenek adı geçiyorsa uygulamayı öner
    const wanted = subject.material_zones.flatMap((z) => z.options.map((o) => ({ z, o }))).filter(({ o }) => norm(o.name).split(' ').some((w) => w.length > 3 && t.includes(w)));
    const zonesText = subject.material_zones.map((z) => `${z.name}: ${z.options.map((o) => o.name).join(', ')}`).join('. ');
    if (wanted.length) return { text: `${subject.name} için bu seçenek mevcut. ${zonesText}.`, products: [subject.id], actions: wanted.slice(0, 3).map(({ z, o }) => ({ label: `${z.name}: ${o.name} uygula`, action: { tool: 'changeProductVariant', productId: subject.id, zoneId: z.id, optionId: o.id } })) };
    if (/ahsap ayak|metal ayak|pirinc ayak|krom ayak/.test(t)) return { text: `${subject.name} için istediğiniz ayak seçeneği katalogda yok. Mevcut seçenekler: ${zonesText}.`, products: [subject.id] };
    return { text: `${subject.name} için değiştirilebilen bölgeler: ${zonesText}.`, products: [subject.id], actions: [{ label: 'Ürünü göster', action: { tool: 'focusProduct', productId: subject.id } }] };
  }
  if (/hangi urun.*(degistir|konfigur|secenek)|konfigure edilebil/.test(t)) {
    const items = catalog.products.filter((p) => p.published && p.material_zones.length > 1);
    return { text: `Birden fazla bölgesi ayrı ayrı değiştirilebilen ${items.length} ürün var: ${items.map((p) => p.name).join(', ')}.`, products: items.slice(0, 4).map((p) => p.id) };
  }

  // ---- bölüme götür
  const zoneHit = ZONE_WORDS.find(([, re]) => re.test(t));
  if (zoneHit && /gotur|git|gidelim|nerede|yonlendir|gec|bolum/.test(t)) return { text: `${zoneName(zoneHit[0])} bölümüne geçiyoruz.`, run: [{ tool: 'navigateToZone', zone: zoneHit[0] }] };

  // ---- "X'e uygun Y öner"
  const cat = CATEGORY_WORDS.find(([, re]) => re.test(t));
  const type = TYPE_WORDS.find((w) => new RegExp(`\\b${w}`).test(t));
  if (/oner|uygun|yakis|kombin|eslik|tamamla/.test(t) && (subject || selected)) {
    const base = subject ?? selected!;
    // Tür sözcüğü ürünün kendi adındaysa ("bu masaya uygun sandalye") istenen tür diğeridir
    const types = TYPE_WORDS.filter((w) => new RegExp(`\\b${w}`).test(t) && !norm(base.name).includes(w));
    const wantCat = CATEGORY_WORDS.find(([, re]) => types.some((w) => re.test(w)))?.[0];
    const recs = recommendProducts(catalog, { forProductId: base.id, category: wantCat, nameHint: types[0], maxPrice: max });
    if (!recs.length) return { text: `${base.name} için bu ölçütlere uyan bir öneri katalogda bulamadım.`, products: [base.id] };
    const same = recs.filter((p) => p.collection === base.collection).length;
    return { text: `${base.name} (${base.collection}) ile birlikte şunları öneririm: ${list(recs)}.${same ? ` İlk ${same} öneri aynı koleksiyondan.` : ' Aynı koleksiyonda uygun parça olmadığı için diğer koleksiyonlardan seçtim.'}`, products: recs.map((p) => p.id) };
  }

  // ---- "modern bir salon oluşturmak istiyorum"
  const style = STYLE_WORDS.find(([, re]) => re.test(t));
  if (style && /olustur|doseme|dose|kur|istiyorum|dekor|oda|salon/.test(t) && !type) {
    const set = ['oturma', 'masa', 'depolama', 'aydinlatma'].flatMap((c) => searchProducts(catalog, { collection: style[0], category: c, maxPrice: max, limit: c === 'oturma' ? 2 : 1 }));
    if (!set.length) return { text: `${style[0]} koleksiyonunda bu bütçeye uyan ürün bulamadım.` };
    const zone = catalog.placements.find((pl) => pl.product_id === set[0].id)?.zone_id;
    return { text: `${style[0]} koleksiyonundan bir başlangıç seti: ${list(set)}. Toplam liste fiyatı ${formatPrice(set.reduce((s, p) => s + p.price, 0))}.`, products: set.map((p) => p.id), actions: zone ? [{ label: `${zoneName(zone)} bölümüne git`, action: { tool: 'navigateToZone', zone } }] : [] };
  }

  // ---- arama
  const attrs = ATTR_WORDS.filter((w) => new RegExp(`\\b${w}`).test(t));
  if (cat || type || attrs.length || max || named.length) {
    if (named.length && !cat && !attrs.length && !max) {
      const p = named[0];
      return { text: `${p.name} (${p.sku}): ${p.description} Ölçüler ${p.width_cm} × ${p.depth_cm} × ${p.height_cm} cm, malzeme ${p.material}, fiyat ${formatPrice(p.price, p.currency)}.`, products: [p.id], actions: [{ label: 'Showroom’da göster', action: { tool: 'focusProduct', productId: p.id } }] };
    }
    const q: SearchQuery = { category: cat?.[0], text: type, maxPrice: max, minWidthCm: /uclu|uc kisilik/.test(t) ? 180 : undefined, limit: 6 };
    let found = searchProducts(catalog, q);
    // Renk / malzeme sözcüklerinin hepsini sağlayanlar önce; yoksa bunu açıkça söyle
    let note = '';
    if (attrs.length) {
      const strict = found.filter((p) => attrs.every((a) => norm([p.name, p.material, p.description, ...p.material_zones.flatMap((z) => z.options.map((o) => o.name))].join(' ')).includes(a)));
      if (strict.length) found = strict;
      else if (found.length) note = ` “${attrs.join(', ')}” özelliğini taşıyan bir sonuç yok; en yakın ürünleri gösteriyorum.`;
    }
    if (!found.length) return { text: `Katalogda bu ölçütlere uyan ürün yok${max ? ` (${formatPrice(max)} altı)` : ''}. Bütçeyi ya da kategoriyi değiştirerek tekrar deneyebilirsiniz.` };
    return { text: `${found.length} ürün buldum${max ? ` (${formatPrice(max)} ve altı)` : ''}: ${list(found.slice(0, 4))}.${note}`, products: found.slice(0, 4).map((p) => p.id) };
  }
  if (zoneHit) return { text: `${zoneName(zoneHit[0])} bölümünü mü arıyorsunuz?`, actions: [{ label: `${zoneName(zoneHit[0])} bölümüne git`, action: { tool: 'navigateToZone', zone: zoneHit[0] } }] };

  return { text: 'Bunu anlayamadım. Ben katalog verisiyle çalışan kural tabanlı bir danışmanım; ürün arayabilir, karşılaştırabilir, öneri sunabilir, sizi bir bölüme götürebilir ve teklif talebinizi hazırlayabilirim.', suggestions: INTRO[ctx.persona].suggestions };
}
