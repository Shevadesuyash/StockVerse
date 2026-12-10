export default function App() {
  const demoMode = import.meta.env.VITE_DEMO_MODE !== 'false';

  return (
    <main>
      <h1>StockVerse</h1>
      <p>Phase 0 repository scaffold</p>
      <p>Demo mode: {demoMode ? 'on' : 'off'}</p>
    </main>
  );
}
