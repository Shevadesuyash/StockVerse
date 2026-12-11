INSERT INTO stores (id, name) VALUES
    ('store-north', 'North Market'),
    ('store-central', 'Central Market'),
    ('store-south', 'South Market');

INSERT INTO stock (store_id, sku, on_hand, reserved, daily_demand, forecast_error_std, lead_time_days) VALUES
    ('store-north', 'SKU-001', 42, 0, 6.0, 1.2, 3),
    ('store-north', 'SKU-002', 18, 0, 4.0, 0.8, 2),
    ('store-central', 'SKU-001', 35, 0, 5.0, 1.0, 3),
    ('store-central', 'SKU-002', 22, 0, 3.5, 0.7, 2),
    ('store-south', 'SKU-001', 27, 0, 4.5, 0.9, 4),
    ('store-south', 'SKU-002', 16, 0, 3.0, 0.6, 2);
