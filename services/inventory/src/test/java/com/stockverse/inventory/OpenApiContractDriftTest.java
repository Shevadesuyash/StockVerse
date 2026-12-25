package com.stockverse.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.RecordComponent;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.yaml.snakeyaml.Yaml;
import com.stockverse.inventory.InventoryDtos.*;

class OpenApiContractDriftTest {
    @Test
    void implementedRoutesAndDtoFieldsMatchInventoryOpenApi() throws Exception {
        Map<String, Object> root = new Yaml().load(Files.readString(Path.of("../../packages/contracts/inventory.openapi.yaml")));
        Map<String, Map<String, Object>> paths = (Map<String, Map<String, Object>>) root.get("paths");
        Set<String> contractRoutes = new HashSet<>();
        paths.forEach((path, methods) -> methods.keySet().forEach(method -> contractRoutes.add(method.toUpperCase() + " " + path)));

        Set<String> implementationRoutes = new HashSet<>();
        for (var method : InventoryController.class.getDeclaredMethods()) {
            GetMapping get = method.getAnnotation(GetMapping.class);
            PostMapping post = method.getAnnotation(PostMapping.class);
            if (get != null) for (String path : get.value()) implementationRoutes.add("GET " + path);
            if (post != null) for (String path : post.value()) implementationRoutes.add("POST " + path);
        }
        assertThat(implementationRoutes).isEqualTo(contractRoutes);

        Map<String, Object> components = (Map<String, Object>) root.get("components");
        Map<String, Map<String, Object>> schemas = (Map<String, Map<String, Object>>) components.get("schemas");
        Map<String, Class<?>> dtoTypes = Map.ofEntries(
                Map.entry("AdjustStockRequest", AdjustStockRequest.class),
                Map.entry("HealthResponse", HealthResponse.class), Map.entry("StockItem", StockItem.class),
                Map.entry("StockListResponse", StockListResponse.class), Map.entry("CreateReservationRequest", CreateReservationRequest.class),
                Map.entry("Reservation", Reservation.class), Map.entry("SuggestionListResponse", SuggestionListResponse.class),
                Map.entry("ReplenishmentSuggestion", ReplenishmentSuggestion.class),
                Map.entry("CreateReplenishmentOrderRequest", CreateReplenishmentOrderRequest.class),
                Map.entry("ReplenishmentOrder", ReplenishmentOrder.class), Map.entry("ApiError", ApiError.class));
        dtoTypes.forEach((schemaName, dtoType) -> {
            Map<String, Object> schema = schemas.get(schemaName);
            Map<String, Object> properties = (Map<String, Object>) schema.get("properties");
            Set<String> fields = new HashSet<>();
            for (RecordComponent component : dtoType.getRecordComponents()) fields.add(component.getName());
            assertThat(properties.keySet()).as("OpenAPI properties for %s", schemaName).isEqualTo(fields);
        });
    }
}
