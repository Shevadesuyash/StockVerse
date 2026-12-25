package com.stockverse.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.hamcrest.Matchers.contains;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import com.jayway.jsonpath.JsonPath;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class InventoryIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        properties.add("spring.datasource.username", POSTGRES::getUsername);
        properties.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired MockMvc mockMvc;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void cleanTestRows() {
        jdbc.update("DELETE FROM stock_adjustments");
        jdbc.update("DELETE FROM reservations WHERE idempotency_key LIKE 'test-%'");
        jdbc.update("DELETE FROM scheduled_receipts WHERE sku LIKE 'TEST-%'");
        jdbc.update("DELETE FROM replenishment_orders WHERE sku LIKE 'TEST-%'");
        jdbc.update("DELETE FROM stock WHERE sku LIKE 'TEST-%'");
    }

    @Test
    void stockEndpointReturnsSeededSkusWithContractFields() throws Exception {
        mockMvc.perform(get("/v1/stores/store-north/stock"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.storeId").value("store-north"))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].sku").isString())
                .andExpect(jsonPath("$.items[0].onHand").isNumber())
                .andExpect(jsonPath("$.items[0].reserved").isNumber())
                .andExpect(jsonPath("$.items[0].available").isNumber())
                .andExpect(jsonPath("$.items[0].daysOfCover").isNumber())
                .andExpect(jsonPath("$.items[0].status").isString());
    }

    @Test
    void stockAdjustmentsReplayOriginalResponseAndEnforceBounds() throws Exception {
        jdbc.update("INSERT INTO stock(store_id,sku,on_hand,reserved,daily_demand,forecast_error_std,lead_time_days) VALUES ('store-north','TEST-ADJUST',10,2,1,0,1)");
        String request = "{\"storeId\":\"store-north\",\"sku\":\"TEST-ADJUST\",\"delta\":-5,\"reason\":\"Direct Sale\",\"idempotencyKey\":\"test-adjust\"}";
        String original = mockMvc.perform(post("/v1/stock/adjust").contentType("application/json").content(request))
                .andExpect(status().isOk()).andExpect(jsonPath("$.onHand").value(5)).andExpect(jsonPath("$.available").value(3))
                .andReturn().getResponse().getContentAsString();
        jdbc.update("UPDATE stock SET on_hand=6 WHERE sku='TEST-ADJUST'");
        String replay = mockMvc.perform(post("/v1/stock/adjust").contentType("application/json").content(request))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(replay).isEqualTo(original);
        assertThat(jdbc.queryForObject("SELECT on_hand FROM stock WHERE sku='TEST-ADJUST'", Integer.class)).isEqualTo(6);
        mockMvc.perform(post("/v1/stock/adjust").contentType("application/json").content(request.replace("-5", "1"))).andExpect(status().isConflict());
        for (int target : new int[] {-1, 1}) {
            mockMvc.perform(post("/v1/stock/adjust").contentType("application/json")
                    .content(request.replace("\"delta\":-5", "\"targetOnHand\":" + target).replace("test-adjust", "test-bound" + target)))
                    .andExpect(status().isConflict());
        }
        mockMvc.perform(post("/v1/stock/adjust").contentType("application/json")
                .content(request.replace("\"delta\":-5", "\"targetOnHand\":2").replace("test-adjust", "test-target")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.onHand").value(2)).andExpect(jsonPath("$.status").value("critical"));
        mockMvc.perform(post("/v1/stock/adjust").contentType("application/json")
                .content(request.replace("\"delta\":-5", "\"delta\":1,\"targetOnHand\":10")))
                .andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM stock_adjustments", Integer.class)).isEqualTo(2);
    }

    @Test
    void concurrentAdjustmentReplaysApplyDeltaExactlyOnce() throws Exception {
        jdbc.update("INSERT INTO stock(store_id,sku,on_hand,reserved,daily_demand,forecast_error_std,lead_time_days) VALUES ('store-north','TEST-ADJUST',10,0,1,0,1)");
        String request = "{\"storeId\":\"store-north\",\"sku\":\"TEST-ADJUST\",\"delta\":5,\"reason\":\"Admin Restock\",\"idempotencyKey\":\"test-parallel-adjust\"}";
        try (var pool = Executors.newFixedThreadPool(8)) {
            var tasks = new ArrayList<java.util.concurrent.Callable<Integer>>();
            for (int i = 0; i < 16; i++) tasks.add(() -> mockMvc.perform(post("/v1/stock/adjust").contentType("application/json").content(request)).andReturn().getResponse().getStatus());
            for (var result : pool.invokeAll(tasks)) assertThat(result.get()).isEqualTo(200);
        }
        assertThat(jdbc.queryForObject("SELECT on_hand FROM stock WHERE sku='TEST-ADJUST'", Integer.class)).isEqualTo(15);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM stock_adjustments", Integer.class)).isEqualTo(1);
    }

    @Test
    void zeroDemandAndZeroAvailableStockIsCriticalWithoutInfinity() throws Exception {
        jdbc.update("INSERT INTO stock(store_id,sku,on_hand,reserved,daily_demand,forecast_error_std,lead_time_days) VALUES ('store-north','TEST-ZERO',0,0,0,0,1)");
        mockMvc.perform(get("/v1/stores/store-north/stock"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[?(@.sku == 'TEST-ZERO')].daysOfCover").value(contains(0.0)))
                .andExpect(jsonPath("$.items[?(@.sku == 'TEST-ZERO')].status").value(contains("critical")));
    }

    @Test
    void flywayAppliesSchemaAndDeterministicSeed() {
        Integer applied = jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE success = true", Integer.class);
        Integer seedRows = jdbc.queryForObject("SELECT COUNT(*) FROM stock WHERE sku IN ('SKU-001','SKU-002')", Integer.class);
        assertThat(applied).isGreaterThanOrEqualTo(3);
        assertThat(seedRows).isEqualTo(6);
    }

    @Test
    void duplicateReservationReplaysOriginalWithoutReservingTwice() throws Exception {
        var request = "{\"storeId\":\"store-north\",\"sku\":\"SKU-001\",\"qty\":2,\"idempotencyKey\":\"test-replay\"}";
        String first = mockMvc.perform(post("/v1/reservations").contentType("application/json").content(request))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String replay = mockMvc.perform(post("/v1/reservations").contentType("application/json").content(request))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(replay, "$.id"))
                .isEqualTo(JsonPath.<String>read(first, "$.id"));
        assertThat(JsonPath.<String>read(replay, "$.storeId"))
                .isEqualTo(JsonPath.<String>read(first, "$.storeId"));
        assertThat(JsonPath.<String>read(replay, "$.sku"))
                .isEqualTo(JsonPath.<String>read(first, "$.sku"));
        assertThat(JsonPath.<Integer>read(replay, "$.qty"))
                .isEqualTo(JsonPath.<Integer>read(first, "$.qty"));
        assertThat(JsonPath.<String>read(replay, "$.status"))
                .isEqualTo(JsonPath.<String>read(first, "$.status"));
        assertThat(JsonPath.<String>read(replay, "$.idempotencyKey"))
                .isEqualTo(JsonPath.<String>read(first, "$.idempotencyKey"));
        Integer reserved = jdbc.queryForObject("SELECT reserved FROM stock WHERE store_id='store-north' AND sku='SKU-001'", Integer.class);
        assertThat(reserved).isEqualTo(2);

        var conflictingRequest = "{\"storeId\":\"store-north\",\"sku\":\"SKU-001\",\"qty\":3,\"idempotencyKey\":\"test-replay\"}";
        mockMvc.perform(post("/v1/reservations").contentType("application/json").content(conflictingRequest))
                .andExpect(status().isConflict());
    }

    @Test
    void tpopUsesDemandReceiptsLeadTimeAndSafetyStock() throws Exception {
        jdbc.update("INSERT INTO stock(store_id,sku,on_hand,reserved,daily_demand,forecast_error_std,lead_time_days) VALUES ('store-north','TEST-TPOP',10,2,3,2,2)");
        jdbc.update("INSERT INTO scheduled_receipts(store_id,sku,qty,arrival_date) VALUES ('store-north','TEST-TPOP',5,CURRENT_DATE + 1)");
        String response = mockMvc.perform(get("/v1/replenishment/suggestions").param("storeId", "store-north"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(response).contains("TEST-TPOP", "\"projectedAvailable\":7.00", "\"safetyStock\":4.67", "\"suggestedQty\":0");
    }

    @Test
    void replenishmentOrderReturnsCreatedAndPersists() throws Exception {
        jdbc.update("INSERT INTO stock(store_id,sku,on_hand,reserved,daily_demand,forecast_error_std,lead_time_days) VALUES ('store-north','TEST-ORDER',5,0,1,0,1)");
        String response = mockMvc.perform(post("/v1/replenishment/orders")
                        .contentType("application/json")
                        .content("{\"storeId\":\"store-north\",\"sku\":\"TEST-ORDER\",\"qty\":4}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("created"))
                .andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(JsonPath.read(response, "$.id"));
        Integer persisted = jdbc.queryForObject("SELECT COUNT(*) FROM replenishment_orders WHERE id = ? AND status = 'created'", Integer.class, id);
        assertThat(persisted).isEqualTo(1);
    }

    @Test
    void receivingOrderUpdatesStockExactlyOnce() throws Exception {
        jdbc.update("INSERT INTO stock(store_id,sku,on_hand,reserved,daily_demand,forecast_error_std,lead_time_days) VALUES ('store-north','TEST-RECEIVE',5,0,1,0,1)");
        String response = mockMvc.perform(post("/v1/replenishment/orders")
                        .contentType("application/json")
                        .content("{\"storeId\":\"store-north\",\"sku\":\"TEST-RECEIVE\",\"qty\":4}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(JsonPath.read(response, "$.id"));
        mockMvc.perform(post("/v1/replenishment/orders/{id}/receive", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("received"));
        assertThat(jdbc.queryForObject("SELECT on_hand FROM stock WHERE store_id='store-north' AND sku='TEST-RECEIVE'", Integer.class)).isEqualTo(9);
        mockMvc.perform(post("/v1/replenishment/orders/{id}/receive", id)).andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT on_hand FROM stock WHERE store_id='store-north' AND sku='TEST-RECEIVE'", Integer.class)).isEqualTo(9);
    }

    @Test
    void exactlyOneOfFiftyParallelRequestsReservesTheLastUnit() throws Exception {
        jdbc.update("INSERT INTO stock(store_id,sku,on_hand,reserved,daily_demand,forecast_error_std,lead_time_days) VALUES ('store-north','TEST-RACE',1,0,1,0,1)");
        var executor = Executors.newFixedThreadPool(50);
        try {
            List<java.util.concurrent.Future<Integer>> responses = new ArrayList<>();
            for (int index = 0; index < 50; index++) {
                int requestNumber = index;
                responses.add(executor.submit(() -> mockMvc.perform(post("/v1/reservations")
                        .contentType("application/json")
                        .content("{\"storeId\":\"store-north\",\"sku\":\"TEST-RACE\",\"qty\":1,\"idempotencyKey\":\"test-race-" + requestNumber + "\"}"))
                        .andReturn().getResponse().getStatus()));
            }
            long created = 0;
            long conflicts = 0;
            for (var response : responses) {
                int code = response.get(30, TimeUnit.SECONDS);
                if (code == 201) created++;
                if (code == 409) conflicts++;
            }
            assertThat(created + conflicts).isEqualTo(50);
            assertThat(created).isEqualTo(1);
            assertThat(conflicts).isEqualTo(49);
            assertThat(jdbc.queryForObject("SELECT reserved FROM stock WHERE store_id='store-north' AND sku='TEST-RACE'", Integer.class)).isEqualTo(1);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void commitAndReleaseUpdateReservationLifecycle() throws Exception {
        String request = "{\"storeId\":\"store-north\",\"sku\":\"SKU-002\",\"qty\":1,\"idempotencyKey\":\"test-commit\"}";
        String body = mockMvc.perform(post("/v1/reservations").contentType("application/json").content(request))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(JsonPath.read(body, "$.id"));
        mockMvc.perform(post("/v1/reservations/{id}/commit", id)).andExpect(status().isOk());

        String releaseRequest = "{\"storeId\":\"store-north\",\"sku\":\"SKU-002\",\"qty\":1,\"idempotencyKey\":\"test-release\"}";
        String releaseBody = mockMvc.perform(post("/v1/reservations").contentType("application/json").content(releaseRequest))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        UUID releaseId = UUID.fromString(JsonPath.read(releaseBody, "$.id"));
        mockMvc.perform(post("/v1/reservations/{id}/release", releaseId)).andExpect(status().isOk());
    }
}
