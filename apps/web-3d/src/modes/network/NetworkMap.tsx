import { useEffect, useMemo, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MapLibreMap, Marker, StyleSpecification } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { DEMO_SEED } from '../../demo/seed';
import { useStockVerseStore } from '../../state/store';
import { aggregateStoreHealth, interpolateRoute, type RouteCoordinate } from '../../lib/network';
import { STOCK_COLORS } from '../../lib/colors';

const localStreetFeatures = DEMO_SEED.stores.flatMap((store) => {
  const [longitude, latitude] = store.position;
  return Array.from({ length: 7 }, (_, index) => {
    const offset = (index - 3) * 0.12;
    return [
      { type: 'Feature' as const, properties: { kind: 'street' as const }, geometry: { type: 'LineString' as const, coordinates: [[longitude - 0.55, latitude + offset], [longitude + 0.55, latitude + offset]] as RouteCoordinate[] } },
      { type: 'Feature' as const, properties: { kind: 'street' as const }, geometry: { type: 'LineString' as const, coordinates: [[longitude + offset, latitude - 0.48], [longitude + offset, latitude + 0.48]] as RouteCoordinate[] } },
    ];
  }).flat();
});

const localStreets = { type: 'FeatureCollection' as const, features: localStreetFeatures };

const LOCAL_STYLE: StyleSpecification = {
  version: 8,
  sources: { 'local-streets': { type: 'geojson', data: localStreets } },
  layers: [
    { id: 'paper', type: 'background', paint: { 'background-color': '#dce8dd' } },
    { id: 'local-street-lines', type: 'line', source: 'local-streets', paint: { 'line-color': '#f7f5e9', 'line-width': 1.4, 'line-opacity': 0.84 } },
  ],
};

interface RouteFeatureCollection {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    properties: { id: string; color: string };
    geometry: { type: 'LineString'; coordinates: RouteCoordinate[] };
  }[];
}

interface StoreMarkerEntry {
  marker: Marker;
  button: HTMLButtonElement;
  summary: HTMLElement;
  inbound: HTMLElement;
}

export interface LiveStoreHealth {
  status: keyof typeof STOCK_COLORS;
  critical: number;
  low: number;
  stockUnits: number;
}

export interface LiveTruckRoute {
  id: string;
  storeId: string;
  coordinates: RouteCoordinate[];
  status: 'in_transit' | 'delivered';
}

interface NetworkMapProps {
  liveMode?: boolean;
  storeHealth?: Record<string, LiveStoreHealth>;
  liveRoutes?: LiveTruckRoute[];
  onLiveRouteArrived?: (routeId: string) => void;
}

const NO_LIVE_ROUTES: LiveTruckRoute[] = [];

const routeCoordinates = (hub: RouteCoordinate, store: RouteCoordinate): RouteCoordinate[] => [
  hub,
  [(hub[0] + store[0]) / 2 + 0.035, (hub[1] + store[1]) / 2],
  store,
];

export function NetworkMap({ liveMode = false, storeHealth, liveRoutes = NO_LIVE_ROUTES, onLiveRouteArrived }: NetworkMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const maplibreRef = useRef<typeof import('maplibre-gl') | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const storeMarkers = useRef(new Map<string, StoreMarkerEntry>());
  const hubMarker = useRef<Marker | null>(null);
  const truckMarkers = useRef(new Map<string, Marker>());
  const animationFrame = useRef<number | null>(null);
  const liveAnimationFrame = useRef<number | null>(null);
  const progress = useRef(new Map<string, number>());
  const liveTruckMarkers = useRef(new Map<string, Marker>());
  const liveProgress = useRef(new Map<string, number>());
  const arrivedRoutes = useRef(new Set<string>());
  const onLiveRouteArrivedRef = useRef(onLiveRouteArrived);
  onLiveRouteArrivedRef.current = onLiveRouteArrived;
  const simulation = useStockVerseStore((state) => state.simulation);
  const playing = useStockVerseStore((state) => state.playing);
  const speed = useStockVerseStore((state) => state.speed);
  const setStore = useStockVerseStore((state) => state.setStore);
  const setMode = useStockVerseStore((state) => state.setMode);
  const summaries = useMemo(() => Object.fromEntries(DEMO_SEED.stores.map((store) => [store.id, aggregateStoreHealth(DEMO_SEED, simulation, store.id)])), [simulation]);
  const summariesRef = useRef(summaries);
  summariesRef.current = summaries;

  useEffect(() => {
    if (!container.current) return undefined;
    const activeTruckMarkers = truckMarkers.current;
    const activeStoreMarkers = storeMarkers.current;
    const activeLiveTruckMarkers = liveTruckMarkers.current;
    const activeLiveProgress = liveProgress.current;
    let disposed = false;
    let map: MapLibreMap | null = null;
    void Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]).then(([maplibre]) => {
      if (disposed || !container.current) return;
      maplibreRef.current = maplibre;
      maplibre.setWorkerUrl(maplibreWorkerUrl);
      const mapInstance = new maplibre.Map({
      container: container.current,
      style: LOCAL_STYLE,
      center: DEMO_SEED.hub.position,
      zoom: 4.45,
      minZoom: 3.5,
      maxZoom: 8,
      attributionControl: false,
      renderWorldCopies: false,
      });
      map = mapInstance;
      mapRef.current = mapInstance;
      mapInstance.addControl(new maplibre.NavigationControl({ showCompass: false }), 'bottom-right');
      mapInstance.once('load', () => {
        mapInstance.fitBounds([[-123.4, 37.2], [-121.6, 48.1]], {
          padding: { top: 150, right: 250, bottom: 105, left: 260 },
          maxZoom: 4.6,
          duration: 0,
        });
      const features = (liveMode ? [] : DEMO_SEED.stores).map((store) => ({
        type: 'Feature' as const,
        properties: { id: store.id, color: STOCK_COLORS[summariesRef.current[store.id].status] },
        geometry: { type: 'LineString' as const, coordinates: routeCoordinates(DEMO_SEED.hub.position, store.position) },
      }));
      const routes: RouteFeatureCollection = { type: 'FeatureCollection', features };
        mapInstance.addSource('demo-routes', { type: 'geojson', data: routes });
        mapInstance.addLayer({ id: 'route-shadow', type: 'line', source: 'demo-routes', paint: { 'line-color': '#42594d', 'line-width': 7, 'line-opacity': 0.12 } });
        mapInstance.addLayer({ id: 'demo-routes-line', type: 'line', source: 'demo-routes', paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-opacity': 0.82, 'line-dasharray': [1.4, 1.3] } });
        const hubElement = document.createElement('div');
        hubElement.className = 'network-hub-marker';
        hubElement.dataset.testid = 'network-hub-marker';
        mapInstance.on('idle', () => {
          if (container.current) container.current.dataset.routeCount = String(mapInstance.queryRenderedFeatures(undefined, { layers: ['demo-routes-line'] }).length);
        });
        hubElement.innerHTML = '<span>✦</span><strong>WEST HUB</strong>';
        hubMarker.current = new maplibre.Marker({ element: hubElement, anchor: 'bottom' }).setLngLat(DEMO_SEED.hub.position).addTo(mapInstance);

        for (const store of DEMO_SEED.stores) {
          const element = document.createElement('div');
          element.className = 'network-store-marker';
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'network-store-button';
          button.setAttribute('aria-label', `Fly to ${store.name}`);
          button.setAttribute('data-testid', 'network-store-marker');
          button.innerHTML = `<span class="network-marker-pin"></span><span class="network-store-card"><strong>${store.name}</strong><small>${store.city}</small><span class="network-health-summary"></span><span class="network-inbound"></span></span>`;
          const summary = button.querySelector<HTMLElement>('.network-health-summary')!;
          const inbound = button.querySelector<HTMLElement>('.network-inbound')!;
          button.addEventListener('click', () => selectStore(store.id));
          element.append(button);
          const marker = new maplibre.Marker({ element, anchor: 'bottom' }).setLngLat(store.position).addTo(mapInstance);
          activeStoreMarkers.set(store.id, { marker, button, summary, inbound });
        }
        setMapReady(true);
      });
    });

    return () => {
      disposed = true;
      if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
      if (liveAnimationFrame.current !== null) cancelAnimationFrame(liveAnimationFrame.current);
      activeTruckMarkers.forEach((marker) => marker.remove());
      activeTruckMarkers.clear();
      activeLiveTruckMarkers.forEach((marker) => marker.remove());
      activeLiveTruckMarkers.clear();
      activeLiveProgress.clear();
      activeStoreMarkers.forEach(({ marker }) => marker.remove());
      activeStoreMarkers.clear();
      hubMarker.current?.remove();
      hubMarker.current = null;
      map?.remove();
      mapRef.current = null;
      maplibreRef.current = null;
    };
  // The load handler must be registered once; the store actions are stable Zustand functions.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setMode, setStore]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    for (const store of DEMO_SEED.stores) {
      const entry = storeMarkers.current.get(store.id);
      if (!entry) continue;
      const summary = storeHealth?.[store.id] ?? summaries[store.id];
      entry.button.style.setProperty('--health-color', STOCK_COLORS[summary.status]);
      entry.summary.textContent = `${summary.critical} critical · ${summary.low} low · ${summary.stockUnits} units`;
      const inboundCount = simulation.orders.filter((order) => order.storeId === store.id && order.status === 'in_transit').length
        + liveRoutes.filter((route) => route.storeId === store.id && route.status === 'in_transit').length;
      entry.inbound.textContent = inboundCount ? `${inboundCount} inbound order${inboundCount === 1 ? '' : 's'}` : 'No inbound orders';
    }
    const source = map.getSource('demo-routes') as GeoJSONSource | undefined;
    if (source) {
      const routes: RouteFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          ...(liveMode ? [] : DEMO_SEED.stores).map((store) => ({
          type: 'Feature' as const,
          properties: { id: store.id, color: STOCK_COLORS[(storeHealth?.[store.id] ?? summaries[store.id]).status] },
          geometry: { type: 'LineString' as const, coordinates: routeCoordinates(DEMO_SEED.hub.position, store.position) },
          })),
          ...liveRoutes.map((route) => ({
            type: 'Feature' as const,
            properties: { id: `live-${route.id}`, color: STOCK_COLORS.low },
            geometry: { type: 'LineString' as const, coordinates: route.coordinates },
          })),
        ],
      };
      source.setData(routes);
    }
  }, [liveMode, liveRoutes, mapReady, simulation, storeHealth, summaries]);

  useEffect(() => {
    const map = mapRef.current;
    const maplibre = maplibreRef.current;
    if (!map || !mapReady || !maplibre) return undefined;
    const active = liveRoutes.filter((route) => route.status === 'in_transit');
    const activeIds = new Set(active.map((route) => route.id));
    for (const [id, marker] of liveTruckMarkers.current) {
      if (!activeIds.has(id)) {
        marker.remove();
        liveTruckMarkers.current.delete(id);
        liveProgress.current.delete(id);
      }
    }
    for (const route of active) {
      if (liveTruckMarkers.current.has(route.id)) continue;
      const element = document.createElement('div');
      element.className = 'network-truck-marker';
      element.setAttribute('aria-label', `Truck delivering to ${route.storeId}`);
      element.setAttribute('data-testid', 'live-truck-marker');
      element.textContent = '▰';
      liveTruckMarkers.current.set(route.id, new maplibre.Marker({ element, anchor: 'center' }).setLngLat(route.coordinates[0]).addTo(map));
      liveProgress.current.set(route.id, 0);
    }
    if (active.length === 0) return undefined;
    let previous = performance.now();
    const animate = (now: number) => {
      const delta = Math.min(80, now - previous);
      previous = now;
      for (const route of active) {
        const marker = liveTruckMarkers.current.get(route.id);
        if (!marker) continue;
        const next = Math.min(1, (liveProgress.current.get(route.id) ?? 0) + delta / 4200);
        liveProgress.current.set(route.id, next);
        marker.setLngLat(interpolateRoute(route.coordinates, next));
        if (next === 1 && !arrivedRoutes.current.has(route.id)) {
          arrivedRoutes.current.add(route.id);
          onLiveRouteArrivedRef.current?.(route.id);
        }
      }
      liveAnimationFrame.current = requestAnimationFrame(animate);
    };
    liveAnimationFrame.current = requestAnimationFrame(animate);
    return () => {
      if (liveAnimationFrame.current !== null) cancelAnimationFrame(liveAnimationFrame.current);
      liveAnimationFrame.current = null;
    };
  }, [liveRoutes, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    const maplibre = maplibreRef.current;
    if (!map || !mapReady || !maplibre) return undefined;
    const active = simulation.orders.filter((order) => order.status === 'in_transit');
    const activeIds = new Set(active.map((order) => order.id));
    for (const [id, marker] of truckMarkers.current) {
      if (!activeIds.has(id)) {
        marker.remove();
        truckMarkers.current.delete(id);
        progress.current.delete(id);
      }
    }
    for (const order of active) {
      if (truckMarkers.current.has(order.id)) continue;
      const store = DEMO_SEED.stores.find((item) => item.id === order.storeId);
      if (!store) continue;
      const element = document.createElement('div');
      element.className = 'network-truck-marker';
      element.setAttribute('aria-label', `Truck delivering to ${store.name}`);
      element.textContent = '▰';
      const marker = new maplibre.Marker({ element, anchor: 'center' }).setLngLat(DEMO_SEED.hub.position).addTo(map);
      truckMarkers.current.set(order.id, marker);
      progress.current.set(order.id, 0);
    }
    if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
    animationFrame.current = null;
    if (!playing || active.length === 0) return undefined;
    let previous = performance.now();
    const animate = (now: number) => {
      const delta = Math.min(80, now - previous);
      previous = now;
      for (const order of active) {
        const store = DEMO_SEED.stores.find((item) => item.id === order.storeId);
        const marker = truckMarkers.current.get(order.id);
        if (!store || !marker) continue;
        const next = Math.min(0.98, (progress.current.get(order.id) ?? 0) + delta * speed / 1000);
        progress.current.set(order.id, next);
        marker.setLngLat(interpolateRoute(routeCoordinates(DEMO_SEED.hub.position, store.position), next));
      }
      animationFrame.current = requestAnimationFrame(animate);
    };
    animationFrame.current = requestAnimationFrame(animate);
    return () => {
      if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
      animationFrame.current = null;
    };
  }, [mapReady, playing, simulation.orders, speed]);

  const selectStore = (storeId: string) => {
    const store = DEMO_SEED.stores.find((item) => item.id === storeId);
    const map = mapRef.current;
    if (!store || !map) {
      setStore(storeId);
      setMode('store');
      return;
    }
    let completed = false;
    const finish = () => {
      if (completed) return;
      completed = true;
      setStore(store.id);
      setMode('store');
    };
    try {
      map.flyTo({ center: store.position, zoom: 7.1, duration: 1250, essential: true });
      map.once('moveend', finish);
      window.setTimeout(finish, 1600);
    } catch {
      finish();
    }
  };

  return <section className="network-view" aria-label="Distribution network">
    <div ref={container} className="network-map" data-testid="network-map" />
    <div className="network-heading glass-panel"><span className="eyebrow">{liveMode ? 'LIVE LOGISTICS NETWORK' : 'DEMO LOGISTICS NETWORK'}</span><h1>One hub. <em>Three markets.</em></h1><p>{liveMode ? 'Inventory health and routed deliveries from live services.' : 'Live stock health and schematic delivery routes across the West Coast.'}</p></div>
    <div className="network-map-legend glass-panel"><span><i style={{ backgroundColor: STOCK_COLORS.healthy }} />Healthy</span><span><i style={{ backgroundColor: STOCK_COLORS.low }} />Low</span><span><i style={{ backgroundColor: STOCK_COLORS.critical }} />Critical</span><span><i style={{ backgroundColor: STOCK_COLORS.overstock }} />Overstock</span></div>
    <footer className="network-attribution">© OpenStreetMap contributors <span>·</span> {liveMode ? 'Routes from PyVRP plan geometry' : 'Demo routes are schematic'}</footer>
  </section>;
}
