package com.stockverse.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
@Testcontainers(disabledWithoutDocker = true)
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
        jdbc.update("DELETE FROM reservations WHERE idempotency_key LIKE 'test-%'");
        jdbc.update("DELETE FROM scheduled_receipts WHERE sku LIKE 'TEST-%'");
        jdbc.update("DELETE FROM stock WHERE sku LIKE 'TEST-%'");
    }

    @Test
    void flywayAppliesSchemaAndDeterministicSeed() {
        Integer applied = jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE success = true", Integer.class);
        Integer seedRows = jdbc.queryForObject("SELECT COUNT(*) FROM stock WHERE sku IN ('SKU-001','SKU-002')", Integer.class);
        assertThat(applied).isGreaterThanOrEqualTo(2);
        assertThat(seedRows).isEqualTo(6);
    }

    @Test
    void duplicateReservationReplaysOriginalWithoutReservingTwice() throws Exception {
        var request = "{\"storeId\":\"store-north\",\"sku\":\"SKU-001\",\"qty\":2,\"idempotencyKey\":\"test-replay\"}";
        String first = mockMvc.perform(post("/v1/reservations").contentType("application/json").content(request))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String replay = mockMvc.perform(post("/v1/reservations").contentType("application/json").content(request))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        assertThat(replay).isEqualTo(first);
        Integer reserved = jdbc.queryForObject("SELECT reserved FROM stock WHERE store_id='store-north' AND sku='SKU-001'", Integer.class);
        assertThat(reserved).isEqualTo(2);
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
