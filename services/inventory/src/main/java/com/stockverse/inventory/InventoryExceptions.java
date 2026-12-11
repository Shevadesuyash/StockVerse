package com.stockverse.inventory;

class InventoryNotFoundException extends RuntimeException {
    InventoryNotFoundException(String message) { super(message); }
}

class InsufficientStockException extends RuntimeException {
    InsufficientStockException(String message) { super(message); }
}

class ReservationConflictException extends RuntimeException {
    ReservationConflictException(String message) { super(message); }
}
