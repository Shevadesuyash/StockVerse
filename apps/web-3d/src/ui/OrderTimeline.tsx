import { useMemo } from 'react';
import { getDayDate } from '../demo/simulator';
import { DEMO_SEED } from '../demo/seed';
import { useStockVerseStore } from '../state/store';
import type { DemoOrder, OrderStatus } from '../demo/types';

const phases: OrderStatus[] = ['pending', 'in_transit', 'delivered'];

export function OrderTimeline() {
  const storeId = useStockVerseStore((state) => state.storeId);
  const simulation = useStockVerseStore((state) => state.simulation);
  const orders = useMemo(() => simulation.orders.filter((order) => order.storeId === storeId).slice(-4).reverse(), [simulation.orders, storeId]);
  return (
    <aside className="order-timeline glass-panel" data-testid="order-timeline" aria-label="Delivery order timeline">
      <div className="panel-kicker">DELIVERY QUEUE <span className="feed-count">{orders.length.toString().padStart(2, '0')}</span></div>
      {orders.length === 0 ? <p className="empty-orders">New replenishment orders will appear here.</p> : (
        <div className="order-list">
          {orders.map((order) => <OrderRow order={order} key={order.id} />)}
        </div>
      )}
    </aside>
  );
}

function OrderRow({ order }: { order: DemoOrder }) {
  const activeIndex = phases.indexOf(order.status);
  return (
    <div className="order-row" data-testid="order-row" data-status={order.status}>
      <div className="order-row-head">
        <span><strong>{order.sku}</strong><small> · {order.qty} units</small></span>
        <small>{getDayDate(DEMO_SEED, order.createdDay).slice(5)}</small>
      </div>
      <div className="order-steps" aria-label={`Order status: ${order.status}`}>
        {phases.map((phase, index) => (
          <div className={`order-step ${index <= activeIndex ? 'done' : ''} ${phase === order.status ? 'current' : ''}`} key={phase}>
            <i /><span>{phase.replace('_', ' ')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
