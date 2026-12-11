import { useEffect, useRef, useState } from 'react';

const pages = [
  { title: 'Welcome to StockVerse', copy: 'Explore a retail network, then fly into any store to inspect its shelves.' },
  { title: 'Inspect a shelf', copy: 'Select a shelf in the 3D store to open SKU details, or use the keyboard SKU selector.' },
  { title: 'Watch the operation', copy: 'Scrub the day slider, create replenishment, or start a story tour. Sound starts muted.' },
];

export function OnboardingTour() {
  const [visible, setVisible] = useState(false);
  const [page, setPage] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try { setVisible(localStorage.getItem('stockverse:onboarding-dismissed') !== 'true'); }
    catch { setVisible(false); }
  }, []);
  useEffect(() => {
    if (!visible) return undefined;
    const buttons = () => [...(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])];
    buttons()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); dismiss(); }
      if (event.key === 'Tab') {
        const nodes = buttons();
        if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes.at(-1)?.focus(); }
        else if (!event.shiftKey && document.activeElement === nodes.at(-1)) { event.preventDefault(); nodes[0]?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [visible, page]);
  function dismiss() {
    try { localStorage.setItem('stockverse:onboarding-dismissed', 'true'); } catch { /* storage can be disabled */ }
    setVisible(false);
  }
  if (!visible) return null;
  const item = pages[page];
  return <div className="onboarding-scrim"><section className="onboarding-card glass-panel" role="dialog" aria-modal="true" aria-labelledby="onboarding-title" ref={dialog}>
    <span className="eyebrow">QUICK TOUR · {page + 1} OF {pages.length}</span><h1 id="onboarding-title">{item.title}</h1><p>{item.copy}</p>
    <div className="onboarding-actions"><button type="button" className="quiet-button" onClick={dismiss}>Skip guide</button>{page > 0 && <button type="button" className="quiet-button" onClick={() => setPage(page - 1)}>Back</button>}{page < pages.length - 1 ? <button type="button" className="primary-button" onClick={() => setPage(page + 1)}>Next</button> : <button type="button" className="primary-button" onClick={dismiss}>Start exploring</button>}</div>
  </section></div>;
}
