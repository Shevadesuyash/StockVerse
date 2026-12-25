package com.stockverse.inventory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.stockverse.inventory.InventoryDtos.*;

@Service
public class InventoryService {
    private static final double SERVICE_LEVEL_Z = 1.65; // 95% one-sided service level.
    private final JdbcTemplate jdbc;
    private final ReservationRepository reservations;
    private final ReservationWriter reservationWriter;
    private final ReplenishmentOrderRepository orders;

    public InventoryService(JdbcTemplate jdbc, ReservationRepository reservations, ReservationWriter reservationWriter,
            ReplenishmentOrderRepository orders) {
        this.jdbc = jdbc;
        this.reservations = reservations;
        this.reservationWriter = reservationWriter;
        this.orders = orders;
    }

    public StockListResponse getStock(String storeId) {
        requireStore(storeId);
        List<StockItem> items = jdbc.query("SELECT store_id, sku, on_hand, reserved, daily_demand FROM stock WHERE store_id = ? ORDER BY sku",
                (rs, row) -> {
                    int onHand = rs.getInt("on_hand");
                    int reserved = rs.getInt("reserved");
                    double demand = rs.getBigDecimal("daily_demand").doubleValue();
                    int available = Math.max(0, onHand - reserved);
                    double cover = available == 0 ? 0.0 : demand <= 0 ? 999.0 : available / demand;
                    String status = available == 0 || cover <= 2 ? "critical" : cover <= 7 ? "low" : "healthy";
                    return new StockItem(rs.getString("store_id"), rs.getString("sku"), onHand, reserved,
                            available, cover, status);
                }, storeId);
        return new StockListResponse(storeId, items);
    }

    @Transactional
    public StockItem adjustStock(AdjustStockRequest request) {
        if ((request.delta() == null) == (request.targetOnHand() == null)
                || !List.of("Manual Recount", "Damaged / Shrink", "Direct Sale", "Admin Restock").contains(request.reason())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Supply exactly one of delta or targetOnHand and a valid reason");
        }
        // Transaction-scoped key lock serializes duplicate requests, including across different SKUs.
        // Hash collisions only serialize unrelated work; the full key still determines identity.
        jdbc.query("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", rs -> { }, request.idempotencyKey());
        var mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        try {
            String payload = mapper.writeValueAsString(request);
            var previous = jdbc.query("SELECT request_json, response_json FROM stock_adjustments WHERE idempotency_key = ?",
                    (rs, row) -> new String[] {rs.getString(1), rs.getString(2)}, request.idempotencyKey());
            if (!previous.isEmpty()) {
                if (!previous.getFirst()[0].equals(payload)) throw new ReservationConflictException("Idempotency key was already used for a different request");
                return mapper.readValue(previous.getFirst()[1], StockItem.class);
            }
            requireStock(request.storeId(), request.sku());
            // Bigint arithmetic avoids integer overflow before the bounds predicate is evaluated.
            int updated = jdbc.update("UPDATE stock SET on_hand = COALESCE(?::bigint, on_hand::bigint + ?::bigint) "
                    + "WHERE store_id = ? AND sku = ? AND COALESCE(?::bigint, on_hand::bigint + ?::bigint) BETWEEN reserved AND 2147483647",
                    request.targetOnHand(), request.delta(), request.storeId(), request.sku(), request.targetOnHand(), request.delta());
            if (updated != 1) throw new ReservationConflictException("Stock must remain nonnegative and at least reserved stock");
            StockItem result = getStock(request.storeId()).items().stream().filter(item -> item.sku().equals(request.sku())).findFirst().orElseThrow();
            jdbc.update("INSERT INTO stock_adjustments (idempotency_key, request_json, response_json) VALUES (?, ?, ?)",
                    request.idempotencyKey(), payload, mapper.writeValueAsString(result));
            return result;
        } catch (com.fasterxml.jackson.core.JsonProcessingException error) {
            throw new IllegalStateException("Cannot serialize stock adjustment", error);
        }
    }

    public Reservation createReservation(CreateReservationRequest request, String headerKey) {
        String key = headerKey == null || headerKey.isBlank() ? request.idempotencyKey() : headerKey;
        if (!request.idempotencyKey().equals(key)) throw new ReservationConflictException("Header and body idempotency keys must match");
        var previous = reservations.findByIdempotencyKey(key);
        if (previous.isPresent()) return replay(previous.get(), request);
        try {
            return toDto(reservationWriter.reserve(request, key));
        } catch (DataIntegrityViolationException duplicateKeyRace) {
            return reservations.findByIdempotencyKey(key).map(entity -> replay(entity, request)).orElseThrow(() -> duplicateKeyRace);
        }
    }

    public Reservation commit(UUID id) { return toDto(reservationWriter.changeStatus(id, "reserved", "committed")); }

    public Reservation release(UUID id) { return toDto(reservationWriter.changeStatus(id, "reserved", "released")); }

    public SuggestionListResponse suggestions(String storeId) {
        requireStore(storeId);
        List<ReplenishmentSuggestion> items = jdbc.query(
                "SELECT s.sku, s.on_hand, s.reserved, s.daily_demand, s.forecast_error_std, s.lead_time_days, "
                        + "COALESCE((SELECT SUM(r.qty) FROM scheduled_receipts r WHERE r.store_id=s.store_id AND r.sku=s.sku AND r.arrival_date <= CURRENT_DATE + s.lead_time_days),0) AS receipts "
                        + "FROM stock s WHERE s.store_id=? ORDER BY s.sku",
                (rs, row) -> {
                    int lead = rs.getInt("lead_time_days");
                    BigDecimal demand = rs.getBigDecimal("daily_demand");
                    BigDecimal projected = rs.getBigDecimal("on_hand").subtract(rs.getBigDecimal("reserved"))
                            .subtract(demand.multiply(BigDecimal.valueOf(lead))).add(rs.getBigDecimal("receipts"));
                    double safety = SERVICE_LEVEL_Z * rs.getBigDecimal("forecast_error_std").doubleValue() * Math.sqrt(lead);
                    BigDecimal safetyStock = BigDecimal.valueOf(safety).setScale(2, RoundingMode.HALF_UP);
                    int suggested = BigDecimal.valueOf(safety).subtract(projected).max(BigDecimal.ZERO)
                            .setScale(0, RoundingMode.CEILING).intValue();
                    return new ReplenishmentSuggestion(storeId, rs.getString("sku"), rs.getInt("on_hand"),
                            projected.setScale(2, RoundingMode.HALF_UP), safetyStock, lead, suggested);
                }, storeId);
        return new SuggestionListResponse(storeId, items);
    }

    @Transactional
    public ReplenishmentOrder createOrder(CreateReplenishmentOrderRequest request) {
        requireStock(request.storeId(), request.sku());
        var entity = orders.save(new ReplenishmentOrderEntity(UUID.randomUUID(), request.storeId(), request.sku(),
                request.qty(), "created", java.time.Instant.now()));
        return new ReplenishmentOrder(entity.getId(), entity.getStoreId(), entity.getSku(), entity.getQty(), entity.getStatus(), entity.getCreatedAt());
    }

    @Transactional
    public ReplenishmentOrder receiveOrder(UUID id) {
        var entity = orders.findByIdForUpdate(id)
                .orElseThrow(() -> new InventoryNotFoundException("Replenishment order was not found"));
        if (!entity.getStatus().equals("created")) {
            throw new ReservationConflictException("Replenishment order has already been received");
        }
        int updated = jdbc.update("UPDATE stock SET on_hand = on_hand + ? WHERE store_id = ? AND sku = ?",
                entity.getQty(), entity.getStoreId(), entity.getSku());
        if (updated != 1) throw new InventoryNotFoundException("Store or SKU was not found");
        entity.markReceived();
        return new ReplenishmentOrder(entity.getId(), entity.getStoreId(), entity.getSku(), entity.getQty(), entity.getStatus(), entity.getCreatedAt());
    }

    private Reservation replay(ReservationEntity entity, CreateReservationRequest request) {
        if (!entity.getStoreId().equals(request.storeId()) || !entity.getSku().equals(request.sku()) || entity.getQty() != request.qty()) {
            throw new ReservationConflictException("Idempotency key was already used for a different request");
        }
        return toDto(entity);
    }

    private Reservation toDto(ReservationEntity entity) {
        return new Reservation(entity.getId(), entity.getStoreId(), entity.getSku(), entity.getQty(), entity.getStatus(), entity.getIdempotencyKey(), entity.getCreatedAt());
    }

    private void requireStore(String storeId) {
        Boolean exists = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM stores WHERE id = ?)", Boolean.class, storeId);
        if (!Boolean.TRUE.equals(exists)) throw new InventoryNotFoundException("Store was not found");
    }

    private void requireStock(String storeId, String sku) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM stock WHERE store_id = ? AND sku = ?", Integer.class, storeId, sku);
        if (count == null || count == 0) throw new InventoryNotFoundException("Store or SKU was not found");
    }
}
