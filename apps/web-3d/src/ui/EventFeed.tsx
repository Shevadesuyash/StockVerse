import { useStockVerseStore } from '../state/store';
import { getDayDate } from '../demo/simulator';
import { DEMO_SEED } from '../demo/seed';

const labels = {
  admin_adjustment: 'Admin stock adjustment',
  sale: 'Demand fulfilled',
  stockout: 'Shelf stockout',
  replenishment_created: 'Replenishment queued',
  truck_arrived: 'Delivery arrived',
} as const;

export function EventFeed() {
  const events = useStockVerseStore((state) => state.simulation.events).slice(-3).reverse();
  return (
    <aside className="event-feed glass-panel">
      <div className="panel-kicker">ACTIVITY <span className="feed-count">{events.length.toString().padStart(2, '0')}</span></div>
      {events.length === 0 ? <div className="empty-feed">Your store is ready.<br />Press play to start the day.</div> : events.map((event) => (
        <div className="feed-item" key={event.id}>
          <span className={`feed-icon ${event.type}`}>{event.type === 'sale' ? '↘' : event.type === 'stockout' ? '!' : event.type === 'truck_arrived' ? '↗' : '+'}</span>
          <span><strong>{labels[event.type]}</strong><small>{event.sku} · {getDayDate(DEMO_SEED, event.day)}</small></span>
        </div>
      ))}
    </aside>
  );
}
