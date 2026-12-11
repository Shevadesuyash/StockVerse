package com.stockverse.inventory;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "reservations")
public class ReservationEntity {
    @Id
    private UUID id;
    @Column(name = "store_id", nullable = false)
    private String storeId;
    @Column(nullable = false)
    private String sku;
    @Column(nullable = false)
    private int qty;
    @Column(nullable = false, length = 20)
    private String status;
    @Column(name = "idempotency_key", nullable = false, length = 128)
    private String idempotencyKey;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ReservationEntity() {}

    public ReservationEntity(UUID id, String storeId, String sku, int qty, String status, String idempotencyKey, Instant createdAt) {
        this.id = id;
        this.storeId = storeId;
        this.sku = sku;
        this.qty = qty;
        this.status = status;
        this.idempotencyKey = idempotencyKey;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public String getStoreId() { return storeId; }
    public String getSku() { return sku; }
    public int getQty() { return qty; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public Instant getCreatedAt() { return createdAt; }
}
