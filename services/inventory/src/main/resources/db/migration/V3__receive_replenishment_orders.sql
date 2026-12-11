ALTER TABLE replenishment_orders
    DROP CONSTRAINT IF EXISTS replenishment_orders_status_check;

ALTER TABLE replenishment_orders
    ADD CONSTRAINT replenishment_orders_status_check
        CHECK (status IN ('created', 'received'));
