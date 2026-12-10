---
name: stock-simulator
description: Maintain the deterministic client-side demo simulator that produces sales, stock depletion, replenishment orders and truck events.
---
- Pure functions, seeded RNG (no Math.random), fully unit-tested.
- Demand = base level × weekly seasonality × promo multiplier × noise.
- Each tick = 1 day; emit events: sale, stockout, replenishment_created, truck_arrived.
- Same input seed must produce identical output (tests assert this).
- Types shared with API contracts so swapping in real data needs no UI change.
