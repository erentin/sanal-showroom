import { useEffect, useRef, useState, type FormEvent } from 'react';
import { intro, respond, type Reply } from '../assistant/engine';
import type { ClientAction } from '../assistant/tools';
import { formatPrice } from '../data/api';
import { STAFF, zoneById } from '../showroom/plan';
import { priceOf, useStore } from '../store';
import type { StaffId } from '../types';
import { Icons, Sheet, Thumb } from './Shell';

interface Message {
  from: 'user' | 'staff';
  text: string;
  reply?: Reply;
}

/** Sunucuda LLM ucu var mı? (Vercel'de ANTHROPIC_API_KEY tanımlıysa). Yoksa yerel danışman kullanılır. */
let llm: Promise<boolean> | null = null;
const llmEnabled = () =>
  (llm ??= fetch('/api/assistant')
    .then((r) => (r.ok ? r.json() : { enabled: false }))
    .then((j: { enabled?: boolean }) => !!j.enabled)
    .catch(() => false));

/** Asistanın çağırabildiği uygulama fonksiyonları. Veri gönderen işlemler (teklif) yalnızca formu açar; gönderimi kullanıcı onaylar. */
export function runAction(a: ClientAction) {
  const s = useStore.getState();
  switch (a.tool) {
    case 'navigateToZone':
      return s.goToZone(a.zone);
    case 'focusProduct':
      return s.select(a.productId);
    case 'changeProductVariant':
      s.setOption(a.productId, a.zoneId, a.optionId);
      return s.select(a.productId);
    case 'addToCollection':
      return s.addToCollection(a.productId);
    case 'showCollection':
      return s.setPanel('collections');
    case 'startTour':
      return s.tourStart();
    case 'prepareQuoteRequest': {
      const c = s.collections.find((x) => x.id === s.activeCollectionId) ?? s.collections[0];
      if (!c?.items.length) return s.notify('Koleksiyonunuz boş; önce bir ürün ekleyin.');
      return s.startQuote(c.items.map((i) => ({ product_id: i.product_id, config: i.config, qty: i.qty })), c.name);
    }
  }
}

const threads: Partial<Record<StaffId, Message[]>> = {};

export function Assistant() {
  const catalog = useStore((s) => s.catalog)!;
  const persona = useStore((s) => s.persona);
  const selected = useStore((s) => s.selectedProductId);
  const st = useStore.getState();
  const staff = STAFF.find((p) => p.id === persona)!;
  const [messages, setMessages] = useState<Message[]>(() => (threads[persona] ??= [{ from: 'staff', text: intro(persona).text, reply: intro(persona) }]));
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'local' | 'llm'>('local');
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages((threads[persona] ??= [{ from: 'staff', text: intro(persona).text, reply: intro(persona) }]));
  }, [persona]);
  useEffect(() => {
    threads[persona] = messages;
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages, persona]);
  useEffect(() => {
    llmEnabled().then((on) => setMode(on ? 'llm' : 'local'));
  }, []);

  const ask = async (text: string) => {
    if (!text.trim() || busy) return;
    const s = useStore.getState();
    const collection = s.collections.find((c) => c.id === s.activeCollectionId) ?? s.collections[0] ?? null;
    const collectionTotal = (collection?.items ?? []).reduce((sum, i) => {
      const p = catalog.products.find((x) => x.id === i.product_id);
      return sum + (p ? priceOf(p, i.config) * i.qty : 0);
    }, 0);
    const history = [...messages, { from: 'user' as const, text }];
    setMessages(history);
    setBusy(true);
    let reply: Reply | null = null;
    if (mode === 'llm') {
      try {
        const sel = catalog.products.find((p) => p.id === s.selectedProductId);
        const r = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            persona: staff.name,
            context: `Kullanıcının bulunduğu bölüm: ${zoneById(s.zoneId)?.name}. Seçili ürün: ${sel ? `${sel.name} (${sel.id})` : 'yok'}. Koleksiyon: ${collection ? `${collection.name}, ${collection.items.length} kalem, tahmini toplam ${formatPrice(collectionTotal)}` : 'boş'}.`,
            catalog: { categories: catalog.categories, products: catalog.products, placements: [], decor: [] },
            messages: history.map((m) => ({ role: m.from === 'user' ? 'user' : 'assistant', content: m.text })),
          }),
        });
        if (r.ok) {
          const j = (await r.json()) as { text: string; products?: string[]; actions?: ClientAction[] };
          const isAuto = (a: ClientAction) => a.tool === 'navigateToZone' || a.tool === 'focusProduct' || a.tool === 'showCollection' || a.tool === 'changeProductVariant';
          const auto = (j.actions ?? []).filter(isAuto);
          const ask2 = (j.actions ?? []).filter((a) => !isAuto(a));
          reply = { text: j.text, products: j.products, run: auto, actions: ask2.map((a) => ({ label: a.tool === 'addToCollection' ? 'Koleksiyona ekle' : 'Teklif formunu aç', action: a })) };
        }
      } catch {
        /* yerel danışmana düş */
      }
    }
    reply ??= respond(text, { catalog, persona, selectedProductId: s.selectedProductId, collection, collectionTotal });
    setBusy(false);
    setMessages((m) => [...m, { from: 'staff', text: reply!.text, reply: reply! }]);
    reply.run?.forEach(runAction);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('q') as HTMLInputElement;
    ask(input.value);
    input.value = '';
  };
  const last = messages[messages.length - 1];

  return (
    <Sheet className="assistant" kicker={staff.role} title={staff.name} onClose={() => st.setPanel('none')}>
      <div className="persona-tabs" role="tablist" aria-label="Danışman seçimi">
        {STAFF.map((p) => (
          <button key={p.id} role="tab" aria-selected={p.id === persona} className={'chip' + (p.id === persona ? ' on' : '')} onClick={() => st.openAssistant(p.id)}>
            {p.name}
          </button>
        ))}
      </div>
      <p className="disclosure">
        {mode === 'llm' ? 'Yanıtlar bir dil modeli tarafından, katalog araçları kullanılarak üretilir.' : 'Bu danışman bir yapay zekâ dil modeli değildir: katalog verisi üzerinde arama ve kurallarla çalışır. Yalnızca katalogda bulunan bilgileri verir.'}
      </p>
      <div className="thread" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={'msg ' + m.from}>
            <p>{m.text}</p>
            {m.reply?.comparison && (
              <table className="compare">
                <thead>
                  <tr>
                    <th />
                    <th>{m.reply.comparison.a.name}</th>
                    <th>{m.reply.comparison.b.name}</th>
                  </tr>
                </thead>
                <tbody>
                  {m.reply.comparison.rows.map((r) => (
                    <tr key={r.label}>
                      <th>{r.label}</th>
                      <td>{r.a}</td>
                      <td>{r.b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {m.reply?.products?.length ? (
              <div className="cards">
                {m.reply.products.map((id) => {
                  const p = catalog.products.find((x) => x.id === id);
                  return p ? (
                    <div key={id} className="card">
                      <button onClick={() => runAction({ tool: 'focusProduct', productId: id })} aria-label={`${p.name} ürününü showroom’da göster`}>
                        <Thumb id={id} />
                        <strong>{p.name}</strong>
                        <span>{formatPrice(p.price, p.currency)}</span>
                      </button>
                      <button className="link" onClick={() => runAction({ tool: 'addToCollection', productId: id })}>
                        Koleksiyona ekle
                      </button>
                    </div>
                  ) : null;
                })}
              </div>
            ) : null}
            {m.reply?.actions?.length ? (
              <div className="msg-actions">
                {m.reply.actions.map((a, k) => (
                  <button key={k} className="btn small" onClick={() => runAction(a.action)}>
                    {a.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {busy && <div className="msg staff typing">…</div>}
        <div ref={end} />
      </div>
      {last?.from === 'staff' && last.reply?.suggestions && (
        <div className="suggestions">
          {last.reply.suggestions.map((s) => (
            <button key={s} className="chip" onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <form className="ask" onSubmit={submit}>
        <input name="q" placeholder={selected ? 'Bu ürün ya da katalog hakkında sorun' : 'Örn. krem rengi üçlü koltuk göster'} aria-label="Danışmana soru" autoComplete="off" maxLength={300} />
        <button className="icon-btn solid" aria-label="Gönder" disabled={busy}>
          <Icons.send size={18} />
        </button>
      </form>
    </Sheet>
  );
}
