package com.stockverse.inventory;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReplenishmentOrderRepository extends JpaRepository<ReplenishmentOrderEntity, UUID> {}
