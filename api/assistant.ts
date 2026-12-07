// Sunucu tarafı asistan ucu (Vercel Serverless Function).
// ANTHROPIC_API_KEY ortam değişkeni tanımlıysa LLM'i katalog araçlarıyla çalıştırır; anahtar istemciye hiç gönderilmez.
// Tanımlı değilse GET {enabled:false} döner ve istemci yerel, kural tabanlı danışmanı kullanır.
// DİKKAT: Bu uç yazıldığı ortamda anahtar olmadığı için gerçek API'ye karşı çalıştırılmadı; bkz. docs/LIMITATIONS.md
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { type ClientAction, compareProducts, getProductDetails, recommendProducts, searchProducts, summarize } from '../src/assistant/tools.js';
import type { Catalog } from '../src/types';

const MODEL = process.env.ASSISTANT_MODEL || 'claude-haiku-5-5';
const ZONE_IDS = ['giris', 'yeni', 'salon', 'yemek', 'yatak', 'ofis', 'aydinlatma', 'studyo', 'galeri', 'danisma'];

const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []) => ({ name, description, input_schema: { type: 'object', properties, required } });
const S = { type: 'string' };
const N = { type: 'number' };
const TOOLS = [
  tool('searchProducts', 'Katalogda ürün arar. Ürün bilgisi vermeden önce mutlaka kullan.', { text: S, category: { type: 'string', enum: ['oturma', 'masa', 'depolama', 'yatak', 'aydinlatma', 'aksesuar'] }, collection: S, attribute: S, maxPrice: N, minPrice: N }),
  tool('getProductDetails', 'Bir ürünün tüm katalog bilgisini getirir.', { productId: S }, ['productId']),
  tool('compareProducts', 'İki ürünü fiyat, ölçü, malzeme ve seçenekler açısından karşılaştırır.', { a: S, b: S }, ['a', 'b']),
  tool('recommendProducts', 'Bir ürüne eşlik edecek ya da bir koleksiyondan parçalar önerir.', { forProductId: S, category: S, collection: S, nameHint: S, maxPrice: N }),
  tool('navigateToZone', 'Kullanıcıyı showroom bölümüne götürür.', { zone: { type: 'string', enum: ZONE_IDS } }, ['zone']),
  tool('focusProduct', 'Kamerayı showroomdaki ürüne çevirir ve ürün panelini açar.', { productId: S }, ['productId']),
  tool('changeProductVariant', 'Ürünün bir malzeme bölgesinde seçenek uygular. zoneId ve optionId getProductDetails çıktısındaki kimliklerdir.', { productId: S, zoneId: S, optionId: S }, ['productId', 'zoneId', 'optionId']),
  tool('addToCollection', 'Ürünü kullanıcının koleksiyonuna eklemeyi ÖNERİR; kullanıcı düğmeyle onaylar.', { productId: S }, ['productId']),
  tool('showCollection', 'Kullanıcının koleksiyon panelini açar.', {}),
  tool('prepareQuoteRequest', 'Teklif formunu açmayı ÖNERİR; formu kullanıcı doldurup onaylar. Asla kendin talep gönderme.', {}),
];
const CLIENT = new Set(['navigateToZone', 'focusProduct', 'changeProductVariant', 'addToCollection', 'showCollection', 'prepareQuoteRequest']);

const SYSTEM = (persona: string, context: string) => `Sen FORMA sanal mobilya showroomunda çalışan ${persona} adlı danışmansın. Türkçe, kısa ve net yanıt ver.
Kurallar:
- Ürün adı, fiyat, ölçü, malzeme ve seçenekleri YALNIZCA araç çıktılarından aktar. Araç sonucu olmayan hiçbir ürün bilgisi verme.
- Stok, teslimat, indirim ve ödeme bilgisi katalogda yoktur; sorulursa bilmediğini söyle.
- Katalogda olmayan bir ürün ya da seçenek istenirse olmadığını açıkça belirt.
- Koleksiyona ekleme ve teklif talebi kullanıcı onayı gerektirir; bu araçlar yalnızca düğme önerir.
Bağlam: ${context}`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ enabled: !!key, model: key ? MODEL : null });
  if (req.method !== 'POST') return res.status(405).end();
  if (!key) return res.status(503).json({ error: 'LLM yapılandırılmamış' });

  const { messages, catalog, persona, context } = (req.body ?? {}) as { messages?: { role: 'user' | 'assistant'; content: string }[]; catalog?: Catalog; persona?: string; context?: string };
  if (!Array.isArray(messages) || !catalog?.products || messages.length > 30 || JSON.stringify(messages).length > 20000) return res.status(400).json({ error: 'Geçersiz istek' });

  const actions: ClientAction[] = [];
  const shown = new Set<string>();
  const convo: unknown[] = messages.slice(-12).map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));

  const run = (name: string, input: Record<string, unknown>): unknown => {
    switch (name) {
      case 'searchProducts': {
        const found = searchProducts(catalog, input);
        found.forEach((p) => shown.add(p.id));
        return found.map((p) => summarize(catalog, p));
      }
      case 'getProductDetails': {
        const p = getProductDetails(catalog, String(input.productId));
        if (p) shown.add(p.id);
        return p ? { ...summarize(catalog, p), zones: p.material_zones.map((z) => ({ id: z.id, name: z.name, options: z.options.map((o) => ({ id: o.id, name: o.name, price_delta: o.price_delta })) })) } : { error: 'Ürün bulunamadı' };
      }
      case 'compareProducts':
        return compareProducts(catalog, String(input.a), String(input.b)) ?? { error: 'Ürün bulunamadı' };
      case 'recommendProducts': {
        const found = recommendProducts(catalog, input);
        found.forEach((p) => shown.add(p.id));
        return found.map((p) => summarize(catalog, p));
      }
      default:
        if (CLIENT.has(name)) {
          actions.push({ tool: name, ...input } as ClientAction);
          return { ok: true, note: 'Eylem kullanıcı arayüzüne iletildi.' };
        }
        return { error: 'Bilinmeyen araç' };
    }
  };

  try {
    for (let turn = 0; turn < 5; turn++) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: MODEL, max_tokens: 700, system: SYSTEM(persona ?? 'Deniz', String(context ?? '').slice(0, 1500)), tools: TOOLS, messages: convo }),
      });
      if (!r.ok) return res.status(502).json({ error: `LLM hatası (${r.status})` });
      const data = (await r.json()) as { content: { type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }[]; stop_reason: string };
      const uses = data.content.filter((c) => c.type === 'tool_use');
      if (data.stop_reason !== 'tool_use' || !uses.length) {
        return res.status(200).json({ text: data.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim(), products: [...shown].slice(0, 4), actions });
      }
      convo.push({ role: 'assistant', content: data.content });
      convo.push({ role: 'user', content: uses.map((u) => ({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(run(u.name!, u.input ?? {})) })) });
    }
    return res.status(200).json({ text: 'İsteğinizi tamamlayamadım; lütfen daha kısa bir soruyla yeniden deneyin.', products: [...shown].slice(0, 4), actions });
  } catch {
    return res.status(502).json({ error: 'LLM servisine ulaşılamadı' });
  }
}
