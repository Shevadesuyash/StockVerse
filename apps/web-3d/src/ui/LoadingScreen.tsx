export function LoadingScreen({ message = 'Preparing your store…' }: { message?: string }) {
  return <div className="polish-loading" role="status" aria-live="polite"><span className="loading-orbit" aria-hidden="true" /><strong>{message}</strong><small>StockVerse · demo workspace</small></div>;
}
