// Katalog üretimi: ürün kayıtları, malzeme bölgeleri, showroom yerleşimleri ve dekor.
// Ölçüler elle yazılmaz; src/data/assets.json içindeki ölçülen model sınırlarından alınır.
// Çıktı: src/data/seed.json (yerel demo verisi) ve supabase/seed.sql
// Kullanım: node scripts/build-catalog.mjs
import fs from 'node:fs';

const assets = JSON.parse(fs.readFileSync('src/data/assets.json', 'utf8'));
const asset = Object.fromEntries(assets.models.map((m) => [m.id, m]));

const categories = [
  ['oturma', 'Oturma'],
  ['masa', 'Masa ve Sehpa'],
  ['depolama', 'Depolama'],
  ['yatak', 'Yatak Odası'],
  ['aydinlatma', 'Aydınlatma'],
  ['aksesuar', 'Aksesuar'],
].map(([id, name], i) => ({ id, name, sort: i + 1 }));

// ---- malzeme bölgesi yardımcıları
const o = (id, name, mode, extra = {}) => ({ id, name, mode, price_delta: 0, ...extra });
const ORIG = (name) => o('orijinal', name, 'original');
const woodTone = (materials, name = 'Yüzey tonu') => ({
  id: 'ton',
  name,
  materials,
  options: [ORIG('Doğal'), o('ceviz', 'Ceviz tonu', 'tint', { color: '#c9a583' }), o('koyu', 'Koyu', 'tint', { color: '#8a6a55', price_delta: 600 })],
});
const METALS = [o('pirinc', 'Pirinç', 'solid', { color: '#b8925a', roughness: 0.3, metalness: 1 }), o('krom', 'Krom', 'solid', { color: '#d8d8dc', roughness: 0.15, metalness: 1, price_delta: 400 })];

// [kimlik, kategori, koleksiyon, ad, fiyat, malzeme, açıklama, bölgeler?]
const P = [
  // ---- Velvet (yeni koleksiyon)
  ['glam-velvet-sofa', 'oturma', 'Velvet', 'Vela Kadife Kanepe', 48900, 'Kadife kumaş, metal ayak', 'Kavisli formlu, ince metal ayaklı kadife kanepe. Koleksiyonun ana parçası.', [
    { id: 'kumas', name: 'Kumaş', materials: ['GlamVelvetSofa_fabric_navy'], options: [ORIG('Lacivert'), o('sampanya', 'Şampanya', 'tint', { color: '#4d4538', sheen_color: '#f3dacb' }), o('gri', 'Gri', 'tint', { color: '#898982', sheen_color: '#edf3ff' }), o('pudra', 'Pudra', 'tint', { color: '#e2c0c2', sheen_color: '#fff3f3', price_delta: 1500 })] },
    { id: 'ayak', name: 'Ayak', materials: ['GlamVelvetSofa_legs'], options: [ORIG('Mat siyah'), ...METALS] },
  ]],
  ['sheen-chair', 'oturma', 'Velvet', 'Mira Kadife Berjer', 17400, 'Kadife kumaş, masif ayak, metal detay', 'Kapitone sırtlı kadife berjer. Kumaş, ahşap ve metal detayı ayrı ayrı seçilebilir.', [
    { id: 'kumas', name: 'Kumaş', materials: ['fabric Mystere Mango Velvet'], options: [ORIG('Mango'), o('petrol', 'Petrol', 'tint', { color: '#005659', sheen_color: '#1e9194' }), o('kum', 'Kum', 'tint', { color: '#b9a48c', sheen_color: '#e6d8c4', price_delta: 600 })] },
    { id: 'ahsap', name: 'Ahşap ayak', materials: ['wood Brown'], options: [ORIG('Kahve'), o('siyah', 'Siyah', 'tint', { color: '#353535' })] },
    { id: 'metal', name: 'Metal detay', materials: ['metal'], options: [ORIG('Gümüş'), METALS[0]] },
  ]],
  ['specular-silk-pouf', 'oturma', 'Velvet', 'Seta İpek Yer Minderi', 6900, 'Şanjan ipek', 'Işığa göre renk değiştiren şanjan ipek kaplı yer minderi.'],
  // ---- Modern Loft
  ['sofa-02', 'oturma', 'Modern Loft', 'Chester Deri Kanepe', 64500, 'Hakiki deri, kapitone', 'Kapitone dikişli, alçak kollu iki kişilik deri kanepe.'],
  ['modern-arm-chair-01', 'oturma', 'Modern Loft', 'Arco Koltuk', 21800, 'Deri minder, masif iskelet', 'Açık ahşap iskeletli, deri minderli koltuk. Minder ve iskelet ayrı ayrı seçilebilir.', [
    { id: 'minder', name: 'Minder', materials: ['modern_arm_chair_01_pillow'], options: [ORIG('Siyah deri'), o('konyak', 'Konyak deri', 'solid', { color: '#7a4a2b', roughness: 0.45 }), o('kum', 'Kum deri', 'solid', { color: '#c9bfae', roughness: 0.5 }), o('antrasit', 'Antrasit kumaş', 'solid', { color: '#4a4c52', roughness: 0.92, price_delta: -1200 })] },
    { id: 'iskelet', name: 'İskelet', materials: ['modern_arm_chair_01_legs'], options: [ORIG('Doğal'), o('koyu', 'Koyu ceviz', 'tint', { color: '#8a6a55' })] },
  ]],
  ['mid-century-lounge-chair', 'oturma', 'Modern Loft', 'Orbit Dinlenme Koltuğu', 38700, 'Deri, kontrplak kabuk, döner metal ayak', 'Döner ayaklı, kabuk formlu deri dinlenme koltuğu.'],
  ['ottoman-01', 'oturma', 'Modern Loft', 'Bloc Deri Puf', 9800, 'Hakiki deri', 'Geniş oturumlu, kalın dikişli deri puf.'],
  ['modern-coffee-table-01', 'masa', 'Modern Loft', 'Linea Orta Sehpa', 12400, 'Meşe, mermer kakma', 'Kızak ayaklı, geometrik kakmalı uzun orta sehpa.'],
  ['modern-coffee-table-02', 'masa', 'Modern Loft', 'Petal Orta Sehpa', 18600, 'Lake gövde, ahşap kafes tabla', 'Kare gövde içinde çiçek formlu ahşap kafes. Tabla ve gövde ayrı ayrı seçilebilir.', [
    { id: 'kafes', name: 'Kafes', materials: ['modern_coffee_table_02_wood'], options: [ORIG('Doğal'), o('koyu', 'Koyu', 'tint', { color: '#8a6a55' })] },
    { id: 'govde', name: 'Gövde', materials: ['modern_coffee_table_02_base'], options: [ORIG('Siyah'), o('fildisi', 'Fildişi', 'solid', { color: '#e9e4da', roughness: 0.45 })] },
  ]],
  ['coffee-table-round-01', 'masa', 'Modern Loft', 'Halo Yuvarlak Sehpa', 14200, 'Lake tabla, krom ayak', 'Yuvarlak tablalı, kıvrımlı krom ayaklı orta sehpa.'],
  ['side-table-01', 'masa', 'Modern Loft', 'Cubo Yan Sehpa', 5600, 'Meşe kaplama', 'Alt raflı kare yan sehpa.', [woodTone(['side_table_01'])]],
  ['modern-wooden-cabinet', 'depolama', 'Modern Loft', 'Riga Konsol', 34800, 'Ceviz, çıtalı kapak, metal ayak', 'Çıtalı sürgü kapaklı, ince metal ayaklı alçak konsol.'],
  ['steel-frame-shelves-03', 'depolama', 'Modern Loft', 'Atelier Raf Sistemi', 23900, 'Çelik çerçeve, meşe raf', 'Çelik çerçeveli, çekmeceli açık raf sistemi. Çerçeve ve çekmeceler ayrı ayrı seçilebilir.', [
    { id: 'raf', name: 'Raflar', materials: ['steel_frame_shelves_03'], options: [ORIG('Doğal'), o('koyu', 'Koyu', 'tint', { color: '#9a7d68' })] },
    { id: 'cekmece', name: 'Çekmeceler', materials: ['steel_frame_shelves_03_drawers'], options: [ORIG('Doğal'), o('koyu', 'Koyu', 'tint', { color: '#8a6a55' })] },
  ]],
  ['industrial-coffee-table', 'masa', 'Modern Loft', 'Truss Yan Sehpa', 8900, 'Dövme demir, masif tabla', 'Kafes kiriş çerçeveli endüstriyel yan sehpa.'],
  // ---- Klasik Salon
  ['sofa-03', 'oturma', 'Klasik Salon', 'Belle Époque Kanepe', 72400, 'Oymalı masif, desenli kumaş', 'Oymalı ahşap çerçeveli, saçaklı üç kişilik kanepe.', [
    { id: 'sacak', name: 'Saçak', materials: ['sofa_03_fringe'], options: [ORIG('Altın'), o('koyu', 'Koyu bronz', 'tint', { color: '#7a6248' })] },
  ]],
  ['sofa-01', 'oturma', 'Klasik Salon', 'Louis İkili Kanepe', 39800, 'Keten kumaş, oymalı masif', 'Kavisli sırtlı, keten döşemeli ikili kanepe.'],
  ['arm-chair-01', 'oturma', 'Klasik Salon', 'Louis Berjer', 19600, 'Keten kumaş, oymalı masif', 'Yüksek sırtlı, kulaklı klasik berjer.'],
  ['green-chair-01', 'oturma', 'Klasik Salon', 'Trianon Koltuk', 16800, 'Kadife, oymalı masif', 'Açık kollu, yeşil kadife döşemeli koltuk.'],
  ['coffee-table-01', 'masa', 'Klasik Salon', 'Turkuaz Orta Sehpa', 15800, 'El boyaması masif', 'Turkuaz eskitme boyalı, çekmeceli orta sehpa.'],
  ['classic-console-01', 'masa', 'Klasik Salon', 'Rocaille Dresuar', 27400, 'Oymalı masif, siyah lake', 'Kıvrımlı ayaklı, oymalı etekli dresuar.'],
  ['side-table-tall-01', 'masa', 'Klasik Salon', 'Tulip Çiçeklik Sehpa', 4900, 'Masif maun', 'Üç ayaklı, yüksek çiçeklik sehpası.'],
  ['ornate-mirror-01', 'aksesuar', 'Klasik Salon', 'Arch Duvar Aynası', 7400, 'Pirinç çerçeve, antik ayna', 'Kemerli, pirinç çerçeveli duvar aynası.'],
  ['chandelier-01', 'aydinlatma', 'Klasik Salon', 'Lumière Avize', 21500, 'Pirinç, kumaş abajur', 'Sekiz kollu, kumaş abajurlu pirinç avize.'],
  // ---- Doğu Mirası
  ['chinese-sofa', 'oturma', 'Doğu Mirası', 'Luohan Sedir', 46800, 'Masif gül ağacı, hasır oturum', 'Üç yanı korkuluklu, hasır oturumlu geleneksel sedir.'],
  ['chinese-armchair', 'oturma', 'Doğu Mirası', 'Guanmao Koltuk', 22400, 'Masif gül ağacı', 'Yüksek sırtlı, boyunduruk başlıklı koltuk.'],
  ['chinese-stool', 'oturma', 'Doğu Mirası', 'Davul Tabure', 6800, 'Masif gül ağacı', 'Davul formlu, kavisli ayaklı tabure.'],
  ['chinese-tea-table', 'masa', 'Doğu Mirası', 'Kang Çay Masası', 13900, 'Masif gül ağacı', 'Alçak, kare tablalı çay masası.'],
  ['chinese-console-table', 'masa', 'Doğu Mirası', 'Altar Konsol', 29800, 'Masif gül ağacı, pirinç kulp', 'Uçları kıvrık tablalı, üç çekmeceli konsol.'],
  ['chinese-cabinet', 'depolama', 'Doğu Mirası', 'Ming Vitrin Dolap', 41200, 'Masif gül ağacı, kafes oyma', 'Üstü açık raflı, altı kapaklı yüksek dolap.'],
  ['chinese-commode', 'depolama', 'Doğu Mirası', 'Ming Komodin', 18400, 'Masif gül ağacı, pirinç menteşe', 'İki kapaklı, pirinç aksamlı alçak dolap.'],
  ['chinese-screen-panels', 'aksesuar', 'Doğu Mirası', 'Dört Kanatlı Paravan', 24600, 'Lake, altın varak', 'Kuş ve çiçek desenli, lake paravan.'],
  ['chinese-chandelier', 'aydinlatma', 'Doğu Mirası', 'Saray Feneri', 16900, 'Masif, ipek pano', 'Altıgen gövdeli, püsküllü asma fener.'],
  // ---- Dining
  ['round-wooden-table-01', 'masa', 'Dining', 'Regent Yuvarlak Masa', 31800, 'Masif maun', 'Tek ayaklı, torna gövdeli yuvarlak yemek masası.'],
  ['painted-wooden-chair-02', 'oturma', 'Dining', 'Provence Sandalye', 3900, 'El boyaması masif', 'Gri-mavi eskitme boyalı, çıtalı sırtlı sandalye.'],
  ['round-wooden-table-02', 'masa', 'Dining', 'Bistro Masa', 11900, 'Masif tabla, metal ayak', 'Yuvarlak tablalı, çelik ayaklı bistro masası.'],
  ['dining-chair-02', 'oturma', 'Dining', 'Capitone Sandalye', 8700, 'Deri, masif ayak', 'Kapitone sırtlı, deri döşemeli sandalye.'],
  ['bar-chair-round-01', 'oturma', 'Dining', 'Rondo Bar Taburesi', 5400, 'Masif ceviz', 'Yuvarlak oturumlu, ayak halkalı bar taburesi.'],
  ['wooden-table-02', 'masa', 'Dining', 'Campo Servis Masası', 9600, 'Masif meşe', 'Konik ayaklı, yalın servis masası.', [woodTone(['wooden_table_02'])]],
  ['wooden-table-03', 'depolama', 'Dining', 'Fabrik Büfe', 26400, 'Geri kazanılmış ahşap, tel kafes', 'Tel kafes kapaklı, çekmeceli büfe.'],
  ['vintage-wooden-drawer-01', 'depolama', 'Dining', 'Arşiv Çekmeceli Dolap', 33600, 'Masif meşe, pirinç etiketlik', 'Sekiz çekmeceli, pirinç kulplu arşiv dolabı.', [woodTone(['vintage_wooden_drawer_01'])]],
  ['chandelier-03', 'aydinlatma', 'Dining', 'Cristal Avize', 28900, 'Pirinç, kristal', 'On iki kollu, kristal damlalı avize.'],
  ['modern-ceiling-lamp-01', 'aydinlatma', 'Dining', 'Globe Sarkıt', 4800, 'Opal cam, metal', 'Opal cam küreli, ince askılı sarkıt.'],
  ['hanging-industrial-lamp', 'aydinlatma', 'Dining', 'Depo Sarkıt', 7600, 'Emaye metal, cam', 'Emaye gövdeli, kafesli endüstriyel sarkıt.'],
  // ---- Bedroom
  ['gothic-bed-01', 'yatak', 'Bedroom', 'Cathedral Karyola', 58600, 'Oymalı masif meşe', 'Sivri kemerli başlıklı, direkli tek kişilik karyola.'],
  ['classic-nightstand-01', 'yatak', 'Bedroom', 'Rocaille Komodin', 9800, 'Oymalı masif, siyah lake', 'Açık gözlü, oymalı etekli komodin.'],
  ['gothic-commode-01', 'depolama', 'Bedroom', 'Cathedral Şifonyer', 32400, 'Oymalı masif meşe', 'Üç çekmeceli, kemer oymalı şifonyer.'],
  ['gothic-cabinet-01', 'depolama', 'Bedroom', 'Cathedral Gardırop', 54800, 'Oymalı masif meşe', 'Dört kapaklı, oyma panolu gardırop.'],
  ['vintage-day-bed', 'yatak', 'Bedroom', 'Riviera Divan', 27900, 'Rattan, masif, pamuk minder', 'Rattan sırtlı, minderli divan.'],
  ['painted-wooden-nightstand', 'yatak', 'Bedroom', 'Provence Komodin', 6200, 'El boyaması masif', 'Tek çekmeceli, eskitme boyalı komodin.'],
  // ---- Home Office
  ['metal-office-desk', 'masa', 'Home Office', 'Factory Çalışma Masası', 24800, 'Çelik gövde, laminat tabla', 'Çift çekmece bloklu çelik çalışma masası.'],
  ['drawer-cabinet', 'depolama', 'Home Office', 'Loft Çekmeceli Raf', 21400, 'Çelik çerçeve, masif çekmece', 'Üstü açık raflı, altı çekmeceli yüksek ünite.'],
  ['wooden-display-shelves-01', 'depolama', 'Home Office', 'Kubik Kitaplık', 17800, 'Meşe kaplama', 'Dokuz gözlü, kutulu kitaplık.', [woodTone(['wooden_display_shelves_01'])]],
  ['small-wooden-table-01', 'masa', 'Home Office', 'Scriba Konsol Masa', 10800, 'Masif meşe, metal çerçeve', 'Çekmeceli, metal travesli dar çalışma masası.'],
  ['desk-lamp-arm-01', 'aydinlatma', 'Home Office', 'Architect Masa Lambası', 5900, 'Boyalı metal', 'Yaylı, çift mafsallı masa lambası.'],
  ['industrial-pipe-lamp', 'aydinlatma', 'Home Office', 'Pipe Masa Lambası', 4200, 'Demir boru, cam ampul', 'Boru gövdeli, filamanlı masa lambası.'],
  // ---- Lighting & Accessories
  ['vintage-oil-lamp', 'aydinlatma', 'Accessories', 'Opal Gaz Lambası', 3600, 'Pirinç, opal cam', 'Çiçek desenli hazneli dekoratif lamba.'],
  ['ceramic-vase-01', 'aksesuar', 'Accessories', 'Alba Vazo No.1', 1900, 'Sırlı seramik', 'Uzun boyunlu, parlak beyaz vazo.'],
  ['ceramic-vase-02', 'aksesuar', 'Accessories', 'Alba Vazo No.2', 2100, 'Mat seramik', 'Geniş gövdeli, mat beyaz vazo.'],
  ['ceramic-vase-03', 'aksesuar', 'Accessories', 'Alba Vazo No.3', 1700, 'Mat seramik', 'Köşeli, ince uzun vazo.'],
  ['ceramic-vase-04', 'aksesuar', 'Accessories', 'Alba Sürahi Vazo', 2300, 'Mat seramik', 'Kulplu, testi formlu vazo.'],
  ['antique-ceramic-vase-01', 'aksesuar', 'Accessories', 'İznik Mavi Vazo', 5800, 'El boyaması seramik', 'Mavi-beyaz çiçek desenli vazo.'],
  ['brass-vase-01', 'aksesuar', 'Accessories', 'Pirinç Şamdan Vazo', 3400, 'Dövme pirinç', 'İnce boyunlu, ayaklı pirinç vazo.'],
  ['brass-vase-03', 'aksesuar', 'Accessories', 'Pirinç Mini Vazo', 1400, 'Kabartma pirinç', 'Kabartma desenli küçük vazo.'],
  ['marble-bust-01', 'aksesuar', 'Accessories', 'Mermer Büst', 12800, 'Mermer', 'Antik Roma üslubunda genç erkek büstü.'],
  ['horse-statue-01', 'aksesuar', 'Accessories', 'Şahlanan At Biblo', 2800, 'Porselen', 'Beyaz porselen at figürü.'],
  ['mantel-clock-01', 'aksesuar', 'Accessories', 'Tambour Şömine Saati', 6400, 'Maun, pirinç', 'Tambur formlu şömine saati.'],
  ['wooden-bowl-01', 'aksesuar', 'Accessories', 'Kütük Kâse', 2200, 'Tek parça masif', 'Doğal kenarlı, elde oyulmuş kâse.'],
  ['chess-set', 'aksesuar', 'Accessories', 'Staunton Satranç Takımı', 7900, 'Mermer tahta, torna taşlar', 'Mermer tahtalı satranç takımı.'],
  ['bronze-whale-statue', 'aksesuar', 'Accessories', 'Kambur Balina Heykeli', 86000, 'Bronz döküm', 'Dalgalar üzerinde yükselen balina; nef galerisinin heykeli.'],
];

const cm = (v) => Math.round(v * 100);
const products = P.map(([id, category_id, collection, name, price, material, description, zones], i) => {
  const a = asset[id];
  if (!a) throw new Error(`Varlık manifestinde yok: ${id}`);
  for (const z of zones ?? []) for (const m of z.materials) if (!a.materials.some((x) => x.name === m)) throw new Error(`${id}: malzeme bulunamadı: ${m}`);
  const [w, h, d] = a.light.size_m;
  return {
    id,
    sku: `FRM-${String(i + 1).padStart(3, '0')}`,
    category_id,
    collection,
    name,
    description,
    width_cm: cm(w),
    depth_cm: cm(d),
    height_cm: cm(h),
    material,
    price,
    currency: 'TRY',
    model_url: a.light.file,
    model_detail_url: a.detail?.file ?? null,
    material_zones: zones ?? [],
    published: true,
    attribution: `${a.title} · ${a.author} · ${a.license} (${a.source})`,
  };
});
const byId = Object.fromEntries(products.map((p) => [p.id, p]));

// ---- yerleşimler: [ürün, bölge, x, z, dönüş°, {y, scale}]
const placements = [];
const put = (product_id, zone_id, x, z, rot_y = 0, { y = 0, scale = 1 } = {}) => {
  if (!byId[product_id]) throw new Error(`Yerleşim: ürün yok: ${product_id}`);
  placements.push({ id: `p${placements.length + 1}`, product_id, zone_id, x, y, z, rot_y, scale });
};
const H = (id) => asset[id].light.size_m[1];

// Karşılama
put('mid-century-lounge-chair', 'giris', -6.7, 9.0, 60);
put('mid-century-lounge-chair', 'giris', -6.7, 11.3, 120);
put('coffee-table-round-01', 'giris', -5.0, 10.15);
// Yeni koleksiyon podyumu (y = 0,14)
put('glam-velvet-sofa', 'yeni', 0, 2.55, 0, { y: 0.14 });
put('sheen-chair', 'yeni', -1.75, 4.25, 40, { y: 0.14 });
put('specular-silk-pouf', 'yeni', 1.5, 4.45, 0, { y: 0.14 });
put('side-table-01', 'yeni', 1.85, 2.75, 0, { y: 0.14 });
put('ceramic-vase-01', 'yeni', 1.85, 2.75, 0, { y: 0.14 + H('side-table-01') });
// Living · Modern Loft
put('sofa-02', 'salon', -17.0, 3.25, 90);
put('modern-arm-chair-01', 'salon', -14.6, 1.45, 0);
put('modern-arm-chair-01', 'salon', -14.6, 5.05, 180);
put('modern-coffee-table-01', 'salon', -15.0, 3.25, 0);
put('ottoman-01', 'salon', -12.9, 3.25, 90);
put('modern-wooden-cabinet', 'salon', -19.55, 3.25, 90);
put('steel-frame-shelves-03', 'salon', -13.6, 5.95, 180);
put('industrial-coffee-table', 'salon', -17.0, 1.55, 0);
put('industrial-pipe-lamp', 'salon', -17.0, 1.55, 90, { y: H('industrial-coffee-table') });
// Living · Klasik Salon
put('sofa-03', 'salon', -17.0, -3.25, 90);
put('arm-chair-01', 'salon', -14.5, -5.25, 0);
put('green-chair-01', 'salon', -14.5, -1.25, 180);
put('coffee-table-01', 'salon', -14.9, -3.25, 90);
put('classic-console-01', 'salon', -17.6, -0.62, 180);
put('ornate-mirror-01', 'salon', -17.6, -0.22, 180, { y: 1.5, scale: 1.5 });
put('sofa-01', 'salon', -11.9, -5.85, 0);
put('side-table-tall-01', 'salon', -19.3, -5.7, 0);
put('antique-ceramic-vase-01', 'salon', -19.3, -5.7, 0, { y: H('side-table-tall-01') });
put('chandelier-01', 'salon', -14.9, -3.25, 0, { y: 3.38 - H('chandelier-01') });
// Living · Doğu Mirası
put('chinese-sofa', 'salon', -17.0, -9.75, 90);
put('chinese-armchair', 'salon', -14.5, -11.45, 0);
put('chinese-armchair', 'salon', -14.5, -8.05, 180);
put('chinese-tea-table', 'salon', -14.8, -9.75, 0);
put('chinese-console-table', 'salon', -15.4, -12.72, 0);
put('chinese-cabinet', 'salon', -19.62, -7.5, 90);
put('chinese-screen-panels', 'salon', -18.75, -9.75, 90);
put('chinese-stool', 'salon', -12.3, -8.9, 0);
put('chinese-stool', 'salon', -12.3, -10.6, 0);
put('chinese-commode', 'salon', -11.2, -12.68, 0, { scale: 0.33 });
put('chinese-chandelier', 'salon', -14.8, -9.75, 0, { y: 3.38 - H('chinese-chandelier') });
// Consultation Lounge
put('dining-chair-02', 'danisma', -16.1, 10.05, 180);
put('dining-chair-02', 'danisma', -14.9, 10.05, 180);
put('sofa-01', 'danisma', -17.4, 12.2, 180);
put('modern-coffee-table-02', 'danisma', -17.4, 10.7, 0);
put('arm-chair-01', 'danisma', -15.5, 11.5, -90);
put('green-chair-01', 'danisma', -19.1, 11.2, 90);
// Dining · Bistro & Bar
put('round-wooden-table-02', 'yemek', 11, 10.6);
put('dining-chair-02', 'yemek', 11, 9.9, 0);
put('dining-chair-02', 'yemek', 11, 11.3, 180);
put('round-wooden-table-02', 'yemek', 14, 11.3);
put('dining-chair-02', 'yemek', 14, 10.6, 0);
put('dining-chair-02', 'yemek', 14, 12.0, 180);
for (const z of [8.8, 10, 11.2]) {
  put('bar-chair-round-01', 'yemek', 17.6, z, 90);
  put('modern-ceiling-lamp-01', 'yemek', 18.5, z, 0, { y: 4.0 - H('modern-ceiling-lamp-01') });
}
put('hanging-industrial-lamp', 'yemek', 11, 10.6, 0, { y: 3.38 - H('hanging-industrial-lamp') });
put('hanging-industrial-lamp', 'yemek', 14, 11.3, 0, { y: 3.38 - H('hanging-industrial-lamp') });
// Dining · Yemek odası
put('round-wooden-table-01', 'yemek', 14.5, 3.25, 0, { scale: 0.76 });
put('painted-wooden-chair-02', 'yemek', 14.5, 2.25, 0);
put('painted-wooden-chair-02', 'yemek', 14.5, 4.25, 180);
put('painted-wooden-chair-02', 'yemek', 13.5, 3.25, 90);
put('painted-wooden-chair-02', 'yemek', 15.5, 3.25, -90);
put('chandelier-03', 'yemek', 14.5, 3.25, 0, { y: 3.28 - H('chandelier-03') });
put('vintage-wooden-drawer-01', 'yemek', 19.3, 3.25, -90);
put('wooden-table-03', 'yemek', 12.4, 0.5, 0);
put('wooden-table-02', 'yemek', 17.6, 5.9, 180);
// Bedroom
put('gothic-bed-01', 'yatak', 14.85, -3.25, -90);
put('classic-nightstand-01', 'yatak', 15.6, -4.6, -90);
put('classic-nightstand-01', 'yatak', 15.6, -1.9, -90);
put('vintage-oil-lamp', 'yatak', 15.6, -4.6, 0, { y: H('classic-nightstand-01'), scale: 0.6 });
put('gothic-commode-01', 'yatak', 13.2, -6.02, 0);
put('ornate-mirror-01', 'yatak', 13.2, -6.32, 0, { y: 1.55, scale: 1.4 });
put('gothic-cabinet-01', 'yatak', 12.4, -0.75, 180);
put('ottoman-01', 'yatak', 13.25, -3.25, 90);
// Bedroom · misafir odası (başlık duvarının arkası)
put('vintage-day-bed', 'yatak', 19.35, -3.25, -90);
put('painted-wooden-nightstand', 'yatak', 19.55, -4.85, -90);
// Home Office
put('metal-office-desk', 'ofis', 8, -10.6, 180);
put('modern-arm-chair-01', 'ofis', 8, -11.85, 0);
put('desk-lamp-arm-01', 'ofis', 7.3, -10.75, 200, { y: H('metal-office-desk') });
put('drawer-cabinet', 'ofis', 5.3, -12.66, 0);
put('wooden-display-shelves-01', 'ofis', 10.6, -12.72, 90);
put('small-wooden-table-01', 'ofis', 4.7, -9.2, 90);
put('steel-frame-shelves-03', 'ofis', 11.45, -10.9, -90);
// Lighting & Accessories: kaidelerin üstü (kaide sırası plan.ts PLINTHS ile aynıdır)
const PL = [[13.3, -12.3, 1.0], [14.6, -12.3, 0.85], [15.9, -12.3, 1.1], [17.2, -12.3, 0.85], [18.5, -12.3, 1.0], [19.3, -11.0, 0.9], [19.3, -9.7, 1.1], [19.3, -8.4, 0.9], [18.2, -7.3, 1.0], [16.9, -7.3, 0.85], [15.6, -7.3, 1.0], [14.3, -7.3, 0.9], [16.0, -9.8, 0.42]];
['ceramic-vase-01', 'ceramic-vase-02', 'marble-bust-01', 'ceramic-vase-04', 'antique-ceramic-vase-01', 'brass-vase-01', 'horse-statue-01', 'mantel-clock-01', 'wooden-bowl-01', 'ceramic-vase-03', 'brass-vase-03', 'vintage-oil-lamp', 'chess-set'].forEach((id, i) => {
  const [x, z, h] = PL[i];
  put(id, 'aydinlatma', x, z, i > 4 && i < 8 ? -90 : i >= 8 && i < 12 ? 180 : 0, { y: h, scale: id === 'horse-statue-01' ? 1.6 : 1 });
});
put('hanging-industrial-lamp', 'aydinlatma', 14.2, -9.8, 0, { y: 3.86 - H('hanging-industrial-lamp') });
put('modern-ceiling-lamp-01', 'aydinlatma', 17.6, -9.2, 0, { y: 3.86 - H('modern-ceiling-lamp-01') });
put('modern-ceiling-lamp-01', 'aydinlatma', 17.9, -10.3, 0, { y: 3.86 - H('modern-ceiling-lamp-01') - 0.3 });
// Nef galerisi ve stüdyo
put('bronze-whale-statue', 'galeri', 0, -3.25, 90, { y: 0.45, scale: 0.62 });
put('bar-chair-round-01', 'studyo', -0.8, -9.0, 180);
put('bar-chair-round-01', 'studyo', 0.8, -9.0, 180);

const unplaced = products.filter((p) => !placements.some((x) => x.product_id === p.id)).map((p) => p.id);
if (unplaced.length) throw new Error('Sahnede yeri olmayan ürünler: ' + unplaced.join(', '));

// ---- dekor (satışta değil, etkileşimsiz): [varlık, bölge, x, y, z, dönüş°, ölçek]
const decor = [];
const deco = (asset_id, zone_id, x, y, z, rot_y = 0, scale = 1) => {
  if (!asset[asset_id]) throw new Error(`Dekor: varlık yok: ${asset_id}`);
  decor.push({ id: `d${decor.length + 1}`, asset_id, model_url: asset[asset_id].light.file, zone_id, x, y, z, rot_y, scale });
};
// Saksılardaki bitkiler (plan.ts PLANTERS ile aynı sıra)
[[-3.1, 12.2, 1.35, 'giris'], [3.1, 12.2, 1.35, 'giris'], [-3.2, -6.3, 1.2, 'galeri'], [3.2, -6.3, 1.2, 'galeri'], [-9.2, 12.3, 1.25, 'danisma'], [9.3, 6.95, 1.1, 'yemek'], [-9.3, -0.1, 1.15, 'salon'], [9.3, -12.3, 1.0, 'ofis'], [-3.2, 0.2, 1.1, 'yeni'], [3.2, 0.2, 1.1, 'yeni']].forEach(([x, z, s, zone], i) =>
  deco(i % 3 === 2 ? 'potted-plant-02' : 'potted-plant-01', zone, x, 0.36, z, i * 67, i % 3 === 2 ? s * 1.3 : s),
);
deco('potted-plant-02', 'giris', 5.6, 1.07, 11.05, 30, 0.55);
deco('potted-plant-04', 'giris', -5.0, 0.49, 10.15, 0, 1.2);
deco('book-encyclopedia-set-01', 'salon', -19.55, 0.68, 2.55, 90);
deco('ceramic-pot', 'salon', -19.55, 0.68, 4.0, 20, 0.6);
deco('standing-picture-frame-01', 'salon', -19.6, 0.68, 3.3, 90, 1.3);
deco('wooden-bowl-02', 'salon', -15.0, 0.39, 3.25, 0, 1.6);
deco('horse-head', 'salon', -17.1, 0.95, -0.62, 180);
deco('standing-picture-frame-02', 'salon', -18.1, 0.95, -0.62, 180, 1.2);
deco('hanging-picture-frame-01', 'salon', -19.94, 1.3, -5.15, 90, 1.2);
deco('hanging-picture-frame-02', 'salon', -19.94, 1.45, -3.25, 90, 1.4);
deco('fancy-picture-frame-01', 'salon', -19.94, 1.5, -1.35, 90, 1.5);
deco('brass-goblets', 'salon', -15.4, 0.66, -12.72, 0);
deco('carved-wooden-plate', 'salon', -14.8, 0.5, -9.75, 0, 1.3);
deco('potted-plant-04', 'danisma', -15.0, 0.78, 8.9, 0, 1.1);
deco('jug-01', 'yemek', 12.4, 0.83, 0.5, 30);
deco('wicker-basket-01', 'yemek', 17.6, 0.8, 5.9, 0);
deco('brass-goblets', 'yemek', 18.5, 1.1, 9.4, 90);
deco('potted-plant-02', 'yemek', 18.5, 1.1, 11.75, 0, 0.5);
deco('wicker-basket-01', 'yatak', 19.55, 0.62, -4.85, 0, 0.8);
deco('potted-plant-04', 'yatak', 15.6, 0.7, -1.9, 0, 1.1);
deco('hanging-picture-frame-02', 'yatak', 19.94, 1.6, -3.25, -90, 1.5);
deco('potted-plant-04', 'ofis', 8.75, 0.79, -10.5, 0, 1.2);
deco('book-encyclopedia-set-01', 'ofis', 4.7, 0.53, -9.2, 90);
deco('potted-plant-02', 'studyo', 1.45, 0.94, -10.0, 0, 0.5);

// Bölümler ve çalışanlar plan.ts'te tanımlıdır; SQL tohumuna oradan aktarılır (tek kaynak).
const planSrc = fs.readFileSync('src/showroom/plan.ts', 'utf8');
const zones = [...planSrc.matchAll(/\{ id: '(\w+)', name: '([^']+)', blurb: '([^']+)', rects: (\[\[.*?\]\]), cam: \[([-\d.]+), ([-\d.]+)\], look: \[([-\d.]+), ([-\d.]+)\]/g)].map((m, i) => ({ id: m[1], showroom_id: 'forma-ana', name: m[2], blurb: m[3], rects: JSON.parse(m[4]), cam_x: +m[5], cam_z: +m[6], look_x: +m[7], look_z: +m[8], sort: i + 1 }));
if (zones.length !== 10) throw new Error('plan.ts bölümleri okunamadı: ' + zones.length);
const employees = [...planSrc.matchAll(/\{ id: '(\w+)', name: '(\w+)', role: '([^']+)', zone: '(\w+)', p: \[([-\d.]+), ([-\d.]+)\]/g)].map((m) => ({ id: m[1], name: m[2], role: m[3], zone_id: m[4], x: +m[5], z: +m[6] }));
if (employees.length !== 3) throw new Error('plan.ts çalışanları okunamadı');

const seed = { categories, products, placements, decor };
fs.writeFileSync('src/data/seed.json', JSON.stringify(seed, null, 1));

// ---- Supabase tohum verisi
const q = (v) => (v === null || v === undefined ? 'null' : typeof v === 'boolean' ? String(v) : typeof v === 'number' ? String(v) : typeof v === 'object' ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb` : `'${String(v).replace(/'/g, "''")}'`);
const insert = (table, rows) => {
  const cols = Object.keys(rows[0]);
  return `insert into ${table} (${cols.join(', ')}) values\n${rows.map((r) => `  (${cols.map((c) => q(r[c])).join(', ')})`).join(',\n')}\non conflict (id) do nothing;\n`;
};
fs.mkdirSync('supabase', { recursive: true });
fs.writeFileSync(
  'supabase/seed.sql',
  [
    '-- Örnek veri. scripts/build-catalog.mjs tarafından üretilir; elle düzenlemeyin.\n',
    insert('categories', categories),
    insert('showroom_zones', zones),
    insert('employees', employees),
    insert('products', products),
    insert('product_placements', placements),
    insert('decor_placements', decor.map(({ model_url, ...d }) => ({ ...d, model_url }))),
  ].join('\n'),
);
const zonesWithConfig = products.filter((p) => p.material_zones.length).length;
console.log(`${products.length} ürün (${zonesWithConfig} tanesi konfigüre edilebilir), ${placements.length} yerleşim, ${decor.length} dekor`);
