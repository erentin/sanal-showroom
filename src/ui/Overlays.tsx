import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useProgress } from '@react-three/drei';
import { BRAND } from '../brand';
import { api, type Account } from '../data/api';
import { STAFF, TOUR, ZONES } from '../showroom/plan';
import { cameraBus, isTouch, pose, useStore } from '../store';
import type { Quality } from '../types';
import { Icons, PlanSvg, Sheet, Wordmark } from './Shell';

/** İlk açılış: marka, gerçek yükleme ilerlemesi ve giriş. Sahne hazır olmadan kullanıcı içeri alınmaz. */
export function Loading() {
  // useProgress doğrudan kullanılırsa her dosya olayında (çoğu başka bileşenin çizimi sırasında) durum güncellenir;
  // bunun yerine depoya abone olunur ve kare başına en çok bir kez yansıtılır.
  const [{ active, progress, loaded }, setP] = useState(() => ({ active: useProgress.getState().active, progress: useProgress.getState().progress, loaded: useProgress.getState().loaded }));
  useEffect(() => {
    let raf = 0;
    const flush = () => {
      raf = 0;
      const s = useProgress.getState();
      setP({ active: s.active, progress: s.progress, loaded: s.loaded });
    };
    const unsub = useProgress.subscribe(() => (raf ||= requestAnimationFrame(flush)));
    return () => (unsub(), cancelAnimationFrame(raf));
  }, []);
  const catalog = useStore((s) => s.catalog !== null);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const peak = useRef(0);
  peak.current = Math.max(peak.current, catalog ? 8 + progress * 0.92 : 4);

  useEffect(() => {
    // Yükleyici boşaldıktan sonra kısa bir süre bekle: art arda başlayan indirmeler arasında erken "hazır" denmesin
    if (!catalog || active || loaded === 0) return setReady(false);
    const t = setTimeout(() => setReady(true), 900);
    return () => clearTimeout(t);
  }, [catalog, active, loaded]);

  const enter = (low = false) => {
    if (low) useStore.getState().setQuality('low');
    setLeaving(true);
    setTimeout(() => useStore.getState().enter(), 650);
  };
  return (
    <div className={'loading' + (leaving ? ' leaving' : '')}>
      <div className="loading-inner">
        <Wordmark />
        <p className="tagline">{BRAND.tagline}</p>
        <p className="lead">{BRAND.description}</p>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ready ? 100 : peak.current)}>
          <div style={{ width: `${ready ? 100 : peak.current}%` }} />
        </div>
        {ready ? (
          <div className="enter">
            <button className="btn primary large" onClick={() => enter()} autoFocus>
              Showroom’a gir
            </button>
            <button className="link" onClick={() => enter(true)}>
              Düşük grafik kalitesiyle gir
            </button>
          </div>
        ) : (
          <p className="status">Karşılama alanı hazırlanıyor · %{Math.round(peak.current)}</p>
        )}
      </div>
      <p className="loading-foot">Sürükleyerek etrafa bakın · zemine tıklayarak yürüyün · mobilyalara dokunarak inceleyin</p>
    </div>
  );
}

/** İçeri girildiğinde Deniz'in karşılaması: tur ya da serbest keşif */
export function Welcome() {
  const entered = useStore((s) => s.entered);
  const helpSeen = useStore((s) => s.helpSeen);
  const tour = useStore((s) => s.tour.active);
  const panel = useStore((s) => s.panel);
  const [dismissed, setDismissed] = useState(false);
  if (!entered || helpSeen || dismissed || tour || panel !== 'none') return null;
  const done = () => {
    setDismissed(true);
    useStore.setState({ helpSeen: true });
  };
  return (
    <div className="welcome" role="dialog" aria-label="Karşılama">
      <span className="kicker">Deniz · Karşılama Görevlisi</span>
      <p>{STAFF[0].greeting}</p>
      <div className="actions">
        <button className="btn primary" onClick={() => (done(), useStore.getState().tourStart())}>
          <Icons.route size={18} /> Rehberli turu başlat
        </button>
        <button className="btn" onClick={done}>
          Kendim gezeceğim
        </button>
        <button className="btn ghost" onClick={() => (done(), useStore.getState().setPanel('help'))}>
          Kontroller
        </button>
      </div>
    </div>
  );
}

export function Help() {
  const close = () => useStore.getState().setPanel('none');
  const rows: [string, string][] = isTouch
    ? [
        ['Etrafa bak', 'Ekranı sürükleyin'],
        ['Yürü', 'Sol alttaki kumanda kolu ya da zemine dokunun'],
        ['Yakınlaş', 'İki parmakla sıkıştırın'],
        ['Ürün seç', 'Mobilyaya dokunun'],
        ['Bölüm değiştir', 'Harita düğmesi ya da mini harita'],
      ]
    : [
        ['Etrafa bak', 'Fareyle sürükleyin'],
        ['Yürü', 'Zemine tıklayın ya da W A S D / ok tuşları (Shift: hızlı)'],
        ['Yakınlaş', 'Fare tekerleği'],
        ['Ürün seç', 'Mobilyaya tıklayın'],
        ['Bölüm değiştir', 'Mini harita ya da Harita menüsü'],
        ['Girişe dön', 'R tuşu ya da FORMA logosu'],
        ['Kapat', 'Esc'],
      ];
  return (
    <Sheet title="Kontroller" onClose={close}>
      <dl className="specs keys">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <button className="btn primary" onClick={() => useStore.getState().tourStart()}>
        <Icons.route size={18} /> Rehberli turu başlat
      </button>
    </Sheet>
  );
}

/** Tam ekran kat planı: bölüm seçilince kamera oraya geçer */
export function Plan() {
  const st = useStore.getState();
  const current = useStore((s) => s.zoneId);
  return (
    <div className="modal" role="dialog" aria-label="Kat planı" onClick={() => st.setPanel('none')}>
      <div className="plan-card" onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <div>
            <span className="kicker">1.040 m² · tek kat</span>
            <h2>Showroom haritası</h2>
          </div>
          <button className="icon-btn" onClick={() => st.setPanel('none')} aria-label="Kapat">
            <Icons.close />
          </button>
        </header>
        <div className="plan-layout">
          <PlanSvg labels onZone={st.goToZone} />
          <ol className="plan-list">
            {ZONES.map((z, i) => (
              <li key={z.id} className={z.id === current ? 'here' : ''}>
                <button onClick={() => st.goToZone(z.id)}>
                  <span className="n">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <strong>{z.name}</strong>
                    <small>{z.blurb}</small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <p className="muted small">Bronz noktalar danışmanları, ok işareti bulunduğunuz yeri ve baktığınız yönü gösterir. Giriş güney cephededir.</p>
      </div>
    </div>
  );
}

/** Rehberli tur kartı: durak bilgisi, ilerleme ve denetimler. Hedefe varıldıktan sonra kendiliğinden ilerler. */
export function Tour() {
  const tour = useStore((s) => s.tour);
  const st = useStore.getState();
  const [dwell, setDwell] = useState(0);
  const HOLD = 9;
  useEffect(() => {
    setDwell(0);
  }, [tour.index, tour.active]);
  useEffect(() => {
    if (!tour.active || tour.paused) return;
    const t = setInterval(() => {
      if (pose.moving) return;
      setDwell((d) => {
        if (d + 0.25 >= HOLD) {
          const s = useStore.getState();
          if (s.tour.index + 1 < TOUR.length) s.tourGo(s.tour.index + 1);
          else s.tourPause(true);
          return 0;
        }
        return d + 0.25;
      });
    }, 250);
    return () => clearInterval(t);
  }, [tour.active, tour.paused, tour.index]);
  if (!tour.active) return null;
  const stop = TOUR[tour.index];
  const last = tour.index === TOUR.length - 1;
  return (
    <div className="tour" role="region" aria-label="Rehberli tur">
      <div className="tour-progress">
        {TOUR.map((_, i) => (
          <span key={i} className={i < tour.index ? 'done' : i === tour.index ? 'now' : ''}>
            {i === tour.index && <i style={{ width: `${(dwell / HOLD) * 100}%` }} />}
          </span>
        ))}
      </div>
      <span className="kicker">
        Durak {tour.index + 1} / {TOUR.length}
      </span>
      <h3>{stop.title}</h3>
      <p aria-live="polite">{stop.text}</p>
      <div className="tour-controls">
        <button className="icon-btn" onClick={() => st.tourGo(tour.index - 1)} disabled={tour.index === 0} aria-label="Önceki durak">
          <Icons.prev size={18} />
        </button>
        <button className="icon-btn" onClick={() => st.tourPause(!tour.paused)} aria-label={tour.paused ? 'Devam et' : 'Duraklat'}>
          {tour.paused ? <Icons.play size={18} /> : <Icons.pause size={18} />}
        </button>
        <button className="icon-btn" onClick={() => (last ? st.tourStop() : st.tourGo(tour.index + 1))} aria-label="Sonraki durak">
          <Icons.next size={18} />
        </button>
        <span className="grow" />
        {last && (
          <button className="btn small" onClick={() => (st.tourStop(), st.openAssistant('mert'))}>
            Mert ile konuş
          </button>
        )}
        <button className="btn small ghost" onClick={() => st.tourStop()}>
          Turu bitir, serbest gez
        </button>
      </div>
    </div>
  );
}

const QUALITY: [Quality, string, string][] = [
  ['auto', 'Otomatik', 'Kare hızına göre kendiliğinden ayarlanır'],
  ['low', 'Düşük', 'Gölge ve efekt yok; uzak bölümler bellekten bırakılır'],
  ['medium', 'Orta', 'Güneş gölgesi, ortam perdelemesi'],
  ['high', 'Yüksek', 'Yüksek çözünürlüklü gölge, parlama, 4x kenar yumuşatma'],
  ['ultra', 'Ultra', 'Tam çözünürlüklü ortam perdelemesi'],
];

function AccountBox() {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [error, setError] = useState('');
  const refresh = () => api.account().then(setAccount).catch(() => setAccount(null));
  useEffect(() => {
    refresh();
  }, []);
  if (api.mode === 'local') return <p className="muted small">Demo modu: hesap sistemi kapalı. Koleksiyonlarınız bu tarayıcıda saklanır. Supabase bağlandığında e-posta ile giriş açılır ve koleksiyonlar hesabınıza bağlanır.</p>;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const signup = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'signup';
    try {
      setError('');
      await (signup ? api.signUp : api.signIn)(String(f.get('email')), String(f.get('password')));
      await refresh();
      const remote = await api.loadCollections();
      const local = useStore.getState().collections;
      // İlk girişte tarayıcıdaki koleksiyonlar hesaba taşınır
      if (remote && !remote.length && local.length) await api.saveCollections(local);
      else if (remote) useStore.getState().setCollections(remote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı');
    }
  };
  if (account === undefined) return null;
  if (account)
    return (
      <p>
        {account.email} olarak giriş yapıldı.{' '}
        <button className="link" onClick={() => api.signOut().then(refresh)}>
          Çıkış yap
        </button>
      </p>
    );
  return (
    <form className="form" onSubmit={submit}>
      <label>
        E-posta
        <input name="email" type="email" required autoComplete="username" />
      </label>
      <label>
        Parola
        <input name="password" type="password" required minLength={8} autoComplete="current-password" />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn primary" value="signin">
          Giriş yap
        </button>
        <button className="btn" value="signup">
          Hesap oluştur
        </button>
      </div>
    </form>
  );
}

export function Settings() {
  const quality = useStore((s) => s.quality);
  const tier = useStore((s) => s.tier);
  const st = useStore.getState();
  return (
    <Sheet title="Ayarlar" onClose={() => st.setPanel('none')}>
      <fieldset className="zone-field">
        <legend>
          Grafik kalitesi <span>etkin kademe: {QUALITY.find((q) => q[0] === tier)?.[1]}</span>
        </legend>
        <div className="radio-list" role="radiogroup">
          {QUALITY.map(([id, name, desc]) => (
            <label key={id} className={quality === id ? 'on' : ''}>
              <input type="radio" name="quality" checked={quality === id} onChange={() => st.setQuality(id)} />
              <span>
                <strong>{name}</strong>
                <small>{desc}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="actions">
        <button className="btn" onClick={() => (st.setPanel('none'), cameraBus.reset?.())}>
          <Icons.home size={18} /> Girişe dön
        </button>
        <button className="btn" onClick={() => st.setPanel('help')}>
          Kontroller
        </button>
      </div>
      <h3>Hesap</h3>
      <AccountBox />
      <h3>Hakkında</h3>
      <p className="muted small">
        {BRAND.name} — {BRAND.tagline}. Sakarya Üniversitesi tezsiz yüksek lisans projesi olarak geliştirilen bir sanal showroom prototipidir; gerçek bir mağazayı ya da satışa sunulan ürünleri temsil etmez. Fiyatlar örnek veridir. 3B modeller açık lisanslıdır (CC0, CC BY, MIT); kaynak listesi yönetim panelinde “Varlıklar” altındadır.
      </p>
      <a className="link" href="#/admin">
        Yönetim paneli
      </a>
    </Sheet>
  );
}
