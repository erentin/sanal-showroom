import { lazy, Suspense, useEffect, useState } from 'react';
import { cameraBus, pose, useStore } from './store';
import { Experience, perfEnabled } from './three/Experience';
import { Assistant } from './ui/Assistant';
import { Catalog } from './ui/Catalog';
import { Collections, Quote } from './ui/Collections';
import { Help, Loading, Plan, Settings, Tour, Welcome } from './ui/Overlays';
import { ProductPanel } from './ui/ProductPanel';
import { ContextBar, Header, Joystick, MiniMap, Toast } from './ui/Shell';

// İnceleme stüdyosu ve yönetim paneli ayrı parçalardır; ihtiyaç anında indirilir.
const Studio = lazy(() => import('./three/Studio').then((m) => ({ default: m.Studio })));
const ThumbStage = lazy(() => import('./three/Studio').then((m) => ({ default: m.ThumbStage })));
const Admin = lazy(() => import('./ui/Admin').then((m) => ({ default: m.Admin })));

function useHashRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#\/?/, '');
}

export function App() {
  const route = useHashRoute();
  const catalog = useStore((s) => s.catalog);
  const error = useStore((s) => s.error);
  const entered = useStore((s) => s.entered);
  const selectedProductId = useStore((s) => s.selectedProductId);
  const inspecting = useStore((s) => s.inspecting);
  const panel = useStore((s) => s.panel);
  const tour = useStore((s) => s.tour.active);

  useEffect(() => {
    useStore.getState().load();
    // Otomatik testler ve hata ayıklama için
    (window as unknown as Record<string, unknown>).__forma = { cameraBus, pose, store: useStore };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const s = useStore.getState();
      if (s.inspecting) s.setInspecting(false);
      else if (s.panel !== 'none') s.setPanel('none');
      else if (s.tour.active) s.tourStop();
      else s.select(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (error)
    return (
      <div className="fatal">
        <h1>Veriler yüklenemedi</h1>
        <p>{error}</p>
        <button className="btn primary" onClick={() => useStore.getState().load()}>
          Yeniden dene
        </button>
      </div>
    );
  if (route === 'admin')
    return (
      <Suspense fallback={null}>
        <Admin />
      </Suspense>
    );
  if (route.startsWith('thumb/'))
    return (
      <Suspense fallback={null}>
        <ThumbStage productId={decodeURIComponent(route.slice(6))} />
      </Suspense>
    );

  const product = catalog?.products.find((p) => p.id === selectedProductId) ?? null;
  const ui = entered && !inspecting && catalog;
  return (
    <div className={'app' + (panel !== 'none' || product ? ' has-panel' : '')}>
      <Experience />
      <div id="fade" />
      {!entered && <Loading />}
      {ui && (
        <>
          <Header />
          {!tour && <MiniMap />}
          <Joystick />
          <ContextBar />
          <Welcome />
          <Tour />
          {product && panel === 'none' && <ProductPanel product={product} />}
          {panel === 'catalog' && <Catalog />}
          {panel === 'collections' && <Collections />}
          {panel === 'quote' && <Quote />}
          {panel === 'assistant' && <Assistant />}
          {panel === 'settings' && <Settings />}
          {panel === 'help' && <Help />}
          {panel === 'plan' && <Plan />}
        </>
      )}
      {inspecting && product && (
        <Suspense fallback={null}>
          <Studio product={product} />
        </Suspense>
      )}
      <Toast />
      {perfEnabled && <div id="perf" className="perf" />}
    </div>
  );
}
