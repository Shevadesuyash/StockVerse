package com.stockverse.inventory;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "replenishment_orders")
public class ReplenishmentOrderEntity {
    @Id
    private UUID id;
    @Column(name = "store_id", nullable = false, length = 80)
    private String storeId;
    @Column(nullable = false, length = 80)
    private String sku;
    @Column(nullable = false)
    private int qty;
    @Column(nullable = false, length = 20)
    private String status;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ReplenishmentOrderEntity() {}

    public ReplenishmentOrderEntity(UUID id, String storeId, String sku, int qty, String status, Instant createdAt) {
        this.id = id;
        this.storeId = storeId;
        this.sku = sku;
        this.qty = qty;
        this.status = status;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public String getStoreId() { return storeId; }
    public String getSku() { return sku; }
    public int getQty() { return qty; }
    public String getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public void markReceived() { this.status = "received"; }
}
