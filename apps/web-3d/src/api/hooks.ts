import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { describeApiError, forecastingApi, inventoryApi, routingApi } from './client';
import type { components } from './generated/inventory';

async function requireResponse<T>(result: { data?: T; error?: unknown; response: Response }): Promise<T> {
  if (result.error !== undefined) {
    throw new Error(`${result.response.status}: ${describeApiError(result.error)}`);
  }
  if (result.data === undefined) throw new Error('The service returned an empty response.');
  return result.data;
}

export const stockKey = (storeId: string) => ['stock', storeId] as const;

export function useAdjustStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: components['schemas']['AdjustStockRequest']) => requireResponse(await inventoryApi.POST('/v1/stock/adjust', { body: input })),
    onSuccess: async (stock) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: stockKey(stock.storeId) }),
        queryClient.invalidateQueries({ queryKey: suggestionsKey(stock.storeId) }),
      ]);
    },
  });
}
export const suggestionsKey = (storeId: string) => ['suggestions', storeId] as const;
export const forecastKey = (storeId: string, sku: string) => ['forecast', storeId, sku] as const;

export async function loadStock(storeId: string) {
  return requireResponse(await inventoryApi.GET('/v1/stores/{id}/stock', { params: { path: { id: storeId } } }));
}

export function useStock(storeId: string) {
  return useQuery({
    queryKey: stockKey(storeId),
    queryFn: async () => loadStock(storeId),
    staleTime: 5_000,
  });
}

export function useSuggestions(storeId: string) {
  return useQuery({
    queryKey: suggestionsKey(storeId),
    queryFn: async () => requireResponse(await inventoryApi.GET('/v1/replenishment/suggestions', { params: { query: { storeId } } })),
    staleTime: 15_000,
  });
}

export function useSkuForecast(storeId: string, sku: string) {
  return useQuery({
    queryKey: forecastKey(storeId, sku),
    queryFn: async () => requireResponse(await forecastingApi.GET('/v1/forecast/{storeId}/{sku}', {
      params: { path: { storeId, sku }, query: { horizon: 14 } },
    })),
    staleTime: 60_000,
  });
}

export function useCreateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { storeId: string; sku: string; qty: number }) => {
      const idempotencyKey = crypto.randomUUID();
      return requireResponse(await inventoryApi.POST('/v1/reservations', {
        body: { ...input, idempotencyKey },
        headers: { 'Idempotency-Key': idempotencyKey },
      }));
    },
    onSuccess: async (reservation) => queryClient.invalidateQueries({ queryKey: stockKey(reservation.storeId) }),
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { storeId: string; sku: string; qty: number }) =>
      requireResponse(await inventoryApi.POST('/v1/replenishment/orders', { body: input })),
    onSuccess: async (order) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: stockKey(order.storeId) }),
        queryClient.invalidateQueries({ queryKey: suggestionsKey(order.storeId) }),
      ]);
    },
  });
}

export function useReceiveOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; storeId: string }) =>
      requireResponse(await inventoryApi.POST('/v1/replenishment/orders/{id}/receive', {
        params: { path: { id: input.id } },
      })),
    onSuccess: async (order) => queryClient.invalidateQueries({ queryKey: stockKey(order.storeId) }),
  });
}

export function usePlanDelivery() {
  return useMutation({
    mutationFn: async (input: {
      storePosition: [number, number];
      hubPosition: [number, number];
      orderId: string;
      qty: number;
    }) => requireResponse(await routingApi.POST('/v1/plan', {
      body: {
        depot: input.hubPosition,
        vehicles: [{ id: 'demo-van-1', capacity: 500, shift: { start: 0, end: 1440 } }],
        jobs: [{ id: input.orderId, loc: input.storePosition, demand: input.qty }],
        maxRuntimeMs: 500,
      },
    })),
  });
}
