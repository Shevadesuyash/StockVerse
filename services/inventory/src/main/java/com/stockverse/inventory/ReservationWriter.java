package com.stockverse.inventory;

import java.time.Instant;
import java.util.UUID;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class ReservationWriter {
    private final JdbcTemplate jdbc;
    private final ReservationRepository reservations;

    public ReservationWriter(JdbcTemplate jdbc, ReservationRepository reservations) {
        this.jdbc = jdbc;
        this.reservations = reservations;
    }

    @Transactional
    public ReservationEntity reserve(InventoryDtos.CreateReservationRequest request, String idempotencyKey) {
        int updated = jdbc.update("UPDATE stock SET reserved = reserved + ? WHERE sku = ? AND store_id = ? AND on_hand - reserved >= ?",
                request.qty(), request.sku(), request.storeId(), request.qty());
        if (updated == 0) {
            boolean exists = Boolean.TRUE.equals(jdbc.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM stock WHERE sku = ? AND store_id = ?)", Boolean.class,
                    request.sku(), request.storeId()));
            if (!exists) throw new InventoryNotFoundException("Store or SKU was not found");
            throw new InsufficientStockException("Insufficient available stock");
        }
        ReservationEntity reservation = new ReservationEntity(UUID.randomUUID(), request.storeId(), request.sku(),
                request.qty(), "reserved", idempotencyKey, Instant.now());
        return reservations.saveAndFlush(reservation);
    }

    @Transactional
    public ReservationEntity changeStatus(UUID id, String expected, String next) {
        ReservationEntity reservation = reservations.findById(id)
                .orElseThrow(() -> new InventoryNotFoundException("Reservation was not found"));
        if (!reservation.getStatus().equals(expected)) {
            if (reservation.getStatus().equals(next)) return reservation;
            throw new ReservationConflictException("Reservation is already " + reservation.getStatus());
        }
        int changed = expected.equals("reserved") && next.equals("committed")
                ? jdbc.update("UPDATE stock SET on_hand = on_hand - ?, reserved = reserved - ? WHERE store_id = ? AND sku = ? AND reserved >= ? AND on_hand >= ?",
                        reservation.getQty(), reservation.getQty(), reservation.getStoreId(), reservation.getSku(), reservation.getQty(), reservation.getQty())
                : jdbc.update("UPDATE stock SET reserved = reserved - ? WHERE store_id = ? AND sku = ? AND reserved >= ?",
                        reservation.getQty(), reservation.getStoreId(), reservation.getSku(), reservation.getQty());
        if (changed == 0) throw new ReservationConflictException("Stock no longer matches the reservation");
        reservation.setStatus(next);
        return reservations.save(reservation);
    }
}
