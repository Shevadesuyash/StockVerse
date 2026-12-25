package com.stockverse.inventory;

import java.util.UUID;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import com.stockverse.inventory.InventoryDtos.*;

@RestController
public class InventoryController {
    private final InventoryService inventory;

    public InventoryController(InventoryService inventory) { this.inventory = inventory; }

    @GetMapping("/health")
    public HealthResponse health() { return new HealthResponse("ok"); }

    @PostMapping("/v1/stock/adjust")
    public StockItem adjustStock(@Valid @RequestBody AdjustStockRequest request) {
        return inventory.adjustStock(request);
    }

    @GetMapping("/v1/stores/{id}/stock")
    public StockListResponse getStoreStock(@PathVariable String id) { return inventory.getStock(id); }

    @PostMapping("/v1/reservations")
    @ResponseStatus(HttpStatus.CREATED)
    public Reservation createReservation(@Valid @RequestBody CreateReservationRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey) {
        return inventory.createReservation(request, idempotencyKey);
    }

    @PostMapping("/v1/reservations/{id}/commit")
    public Reservation commitReservation(@PathVariable UUID id) { return inventory.commit(id); }

    @PostMapping("/v1/reservations/{id}/release")
    public Reservation releaseReservation(@PathVariable UUID id) { return inventory.release(id); }

    @GetMapping("/v1/replenishment/suggestions")
    public SuggestionListResponse suggestions(@RequestParam String storeId) { return inventory.suggestions(storeId); }

    @PostMapping("/v1/replenishment/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public ReplenishmentOrder createOrder(@Valid @RequestBody CreateReplenishmentOrderRequest request) {
        return inventory.createOrder(request);
    }

    @PostMapping("/v1/replenishment/orders/{id}/receive")
    public ReplenishmentOrder receiveOrder(@PathVariable UUID id) { return inventory.receiveOrder(id); }
}
