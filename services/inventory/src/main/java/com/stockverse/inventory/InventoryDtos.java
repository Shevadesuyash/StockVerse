package com.stockverse.inventory;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class InventoryDtos {
    private InventoryDtos() {}

    public record HealthResponse(String status) {}

    public record AdjustStockRequest(
            @NotBlank @Size(max = 80) String storeId,
            @NotBlank @Size(max = 80) String sku,
            Integer delta,
            Integer targetOnHand,
            @NotBlank String reason,
            @NotBlank @Size(max = 128) String idempotencyKey) {}

    public record StockListResponse(String storeId, List<StockItem> items) {}

    public record StockItem(
            String storeId,
            String sku,
            int onHand,
            int reserved,
            int available,
            double daysOfCover,
            String status) {}

    public record CreateReservationRequest(
            @NotBlank String storeId,
            @NotBlank String sku,
            @Min(1) int qty,
            @NotBlank @Size(max = 128) String idempotencyKey) {}

    public record Reservation(
            UUID id,
            String storeId,
            String sku,
            int qty,
            String status,
            String idempotencyKey,
            Instant createdAt) {}

    public record SuggestionListResponse(String storeId, List<ReplenishmentSuggestion> items) {}

    public record ReplenishmentSuggestion(
            String storeId,
            String sku,
            int onHand,
            BigDecimal projectedAvailable,
            BigDecimal safetyStock,
            int leadTimeDays,
            int suggestedQty) {}

    public record CreateReplenishmentOrderRequest(
            @NotBlank String storeId,
            @NotBlank String sku,
            @Min(1) int qty) {}

    public record ReplenishmentOrder(UUID id, String storeId, String sku, int qty, String status, Instant createdAt) {}

    public record ApiError(String type, String title, int status, String detail) {}
}
