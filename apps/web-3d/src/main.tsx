import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './app/App';
import { LoadingScreen } from './ui/LoadingScreen';

const LiveApp = lazy(() => import('./app/LiveApp').then((module) => ({ default: module.LiveApp })));
const demoMode = import.meta.env.VITE_DEMO_MODE !== 'false';
const liveQueryClient = demoMode ? null : new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {demoMode
      ? <App />
      : <QueryClientProvider client={liveQueryClient!}><Suspense fallback={<LoadingScreen message="Connecting to StockVerse services…" />}><LiveApp /></Suspense></QueryClientProvider>}
  </React.StrictMode>,
);
