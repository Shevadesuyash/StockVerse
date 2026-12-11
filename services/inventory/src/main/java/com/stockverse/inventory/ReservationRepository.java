package com.stockverse.inventory;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReservationRepository extends JpaRepository<ReservationEntity, UUID> {
    Optional<ReservationEntity> findByIdempotencyKey(String idempotencyKey);
}
