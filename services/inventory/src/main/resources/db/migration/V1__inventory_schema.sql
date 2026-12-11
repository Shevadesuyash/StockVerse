CREATE TABLE stores (
    id VARCHAR(80) PRIMARY KEY,
    name VARCHAR(160) NOT NULL
);

CREATE TABLE stock (
    store_id VARCHAR(80) NOT NULL REFERENCES stores(id),
    sku VARCHAR(80) NOT NULL,
    on_hand INTEGER NOT NULL CHECK (on_hand >= 0),
    reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0 AND reserved <= on_hand),
    daily_demand NUMERIC(12, 4) NOT NULL DEFAULT 1 CHECK (daily_demand >= 0),
    forecast_error_std NUMERIC(12, 4) NOT NULL DEFAULT 0 CHECK (forecast_error_std >= 0),
    lead_time_days INTEGER NOT NULL DEFAULT 3 CHECK (lead_time_days >= 1),
    PRIMARY KEY (store_id, sku)
);

CREATE TABLE scheduled_receipts (
    id BIGSERIAL PRIMARY KEY,
    store_id VARCHAR(80) NOT NULL,
    sku VARCHAR(80) NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    arrival_date DATE NOT NULL,
    FOREIGN KEY (store_id, sku) REFERENCES stock(store_id, sku)
);

CREATE TABLE reservations (
    id UUID PRIMARY KEY,
    store_id VARCHAR(80) NOT NULL,
    sku VARCHAR(80) NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('reserved', 'committed', 'released')),
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL,
    FOREIGN KEY (store_id, sku) REFERENCES stock(store_id, sku)
);

CREATE TABLE replenishment_orders (
    id UUID PRIMARY KEY,
    store_id VARCHAR(80) NOT NULL,
    sku VARCHAR(80) NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    status VARCHAR(20) NOT NULL CHECK (status = 'created'),
    created_at TIMESTAMPTZ NOT NULL,
    FOREIGN KEY (store_id, sku) REFERENCES stock(store_id, sku)
);
