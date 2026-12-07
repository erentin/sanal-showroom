import { lazy, Suspense, useEffect, useState } from 'react';
import { useStore } from './store';
import { Showroom } from './three/Showroom';
import { CollectionDrawer, Help, Loader, ProductList, ProductPanel, TopBar } from './ui/Panels';

// Yakın inceleme ve yönetim paneli ayrı parçalar halinde, ihtiyaç anında yüklenir.
const Inspect = lazy(() => import('./three/Inspect').then((m) => ({ default: m.Inspect })));
const Preview = lazy(() => import('./three/Inspect').then((m) => ({ default: m.Preview })));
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
  const { catalog, error, selectedProductId, inspecting, panel, helpSeen } = useStore();

  useEffect(() => {
    useStore.getState().load();
  }, []);
  useEffect(() => {
    if (catalog && !helpSeen && route !== 'admin') useStore.getState().setPanel('help');
  }, [catalog, helpSeen, route]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const s = useStore.getState();
      if (s.inspecting) s.setInspecting(false);
      else if (s.panel !== 'none') s.setPanel('none');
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

  if (route.startsWith('onizleme/'))
    return (
      <Suspense fallback={null}>
        <Preview url={decodeURIComponent(route.slice('onizleme/'.length))} />
      </Suspense>
    );

  const product = catalog?.products.find((p) => p.id === selectedProductId) ?? null;

  return (
    <div className="app">
      <Showroom />
      <Loader />
      {!inspecting && <TopBar />}
      {!inspecting && product && panel === 'none' && <ProductPanel product={product} />}
      {!inspecting && catalog && panel === 'list' && <ProductList />}
      {!inspecting && catalog && panel === 'collection' && <CollectionDrawer />}
      {catalog && panel === 'help' && <Help />}
      {inspecting && product && (
        <Suspense fallback={null}>
          <Inspect product={product} />
        </Suspense>
      )}
    </div>
  );
}
