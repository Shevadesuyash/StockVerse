package com.stockverse.inventory;

import java.util.UUID;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReplenishmentOrderRepository extends JpaRepository<ReplenishmentOrderEntity, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from ReplenishmentOrderEntity o where o.id = :id")
    Optional<ReplenishmentOrderEntity> findByIdForUpdate(@Param("id") UUID id);
}
