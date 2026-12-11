import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { GeoJSONSource, Map as MapLibreMap, Marker, StyleSpecification } from 'maplibre-gl';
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

const routeCoordinates = (hub: RouteCoordinate, store: RouteCoordinate): RouteCoordinate[] => [
  hub,
  [(hub[0] + store[0]) / 2 + 0.035, (hub[1] + store[1]) / 2],
  store,
];

export function NetworkMap() {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const maplibreRef = useRef<typeof import('maplibre-gl') | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const truckMarkers = useRef(new Map<string, Marker>());
  const animationFrame = useRef<number | null>(null);
  const progress = useRef(new Map<string, number>());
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
    let disposed = false;
    let map: MapLibreMap | null = null;
    void Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]).then(([maplibre]) => {
      if (disposed || !container.current) return;
      maplibreRef.current = maplibre;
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
      const features = DEMO_SEED.stores.map((store) => ({
        type: 'Feature' as const,
        properties: { id: store.id, color: STOCK_COLORS[summariesRef.current[store.id].status] },
        geometry: { type: 'LineString' as const, coordinates: routeCoordinates(DEMO_SEED.hub.position, store.position) },
      }));
      const routes: RouteFeatureCollection = { type: 'FeatureCollection', features };
        mapInstance.addSource('demo-routes', { type: 'geojson', data: routes });
        mapInstance.addLayer({ id: 'route-shadow', type: 'line', source: 'demo-routes', paint: { 'line-color': '#42594d', 'line-width': 7, 'line-opacity': 0.12 } });
        mapInstance.addLayer({ id: 'demo-routes-line', type: 'line', source: 'demo-routes', paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-opacity': 0.82, 'line-dasharray': [1.4, 1.3] } });
      });

    setMapReady(true);
    });

    return () => {
      disposed = true;
      if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
      activeTruckMarkers.forEach((marker) => marker.remove());
      activeTruckMarkers.clear();
      map?.remove();
      mapRef.current = null;
      maplibreRef.current = null;
    };
  }, [setMode, setStore]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource('demo-routes') as GeoJSONSource | undefined;
    if (source) {
      const routes: RouteFeatureCollection = {
        type: 'FeatureCollection',
        features: DEMO_SEED.stores.map((store) => ({
          type: 'Feature',
          properties: { id: store.id, color: STOCK_COLORS[summaries[store.id].status] },
          geometry: { type: 'LineString', coordinates: routeCoordinates(DEMO_SEED.hub.position, store.position) },
        })),
      };
      source.setData(routes);
    }
  }, [mapReady, simulation, summaries]);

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
    <svg className="network-route-fallback" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M32 42 Q43 30 56 20" stroke={STOCK_COLORS[summaries['store-north'].status]} />
      <path d="M32 42 Q42 39 52 44" stroke={STOCK_COLORS[summaries['store-central'].status]} />
      <path d="M32 42 Q36 57 43 70" stroke={STOCK_COLORS[summaries['store-south'].status]} />
    </svg>
    <div className="network-hub-marker" style={{ left: '32%', top: '42%' }}><span>✦</span><strong>WEST HUB</strong></div>
    {DEMO_SEED.stores.map((store, index) => {
      const summary = summaries[store.id];
      const inboundCount = simulation.orders.filter((order) => order.storeId === store.id && order.status === 'in_transit').length;
      const positions = [{ left: '56%', top: '20%' }, { left: '52%', top: '44%' }, { left: '43%', top: '70%' }];
      return <button key={store.id} type="button" className="network-store-button network-store-overlay" data-testid="network-store-marker" aria-label={`Fly to ${store.name}`} style={{ ...positions[index], '--health-color': STOCK_COLORS[summary.status] } as CSSProperties} onClick={() => selectStore(store.id)}>
        <span className="network-marker-pin" />
        <span className="network-store-card"><strong>{store.name}</strong><small>{store.city}</small><span className="network-health-summary">{summary.critical} critical · {summary.low} low · {summary.stockUnits} units</span><span className="network-inbound">{inboundCount ? `${inboundCount} inbound order${inboundCount === 1 ? '' : 's'}` : 'No inbound orders'}</span></span>
      </button>;
    })}
    <div className="network-heading glass-panel"><span className="eyebrow">DEMO LOGISTICS NETWORK</span><h1>One hub. <em>Three markets.</em></h1><p>Live stock health and schematic delivery routes across the West Coast.</p></div>
    <div className="network-map-legend glass-panel"><span><i style={{ backgroundColor: STOCK_COLORS.healthy }} />Healthy</span><span><i style={{ backgroundColor: STOCK_COLORS.low }} />Low</span><span><i style={{ backgroundColor: STOCK_COLORS.critical }} />Critical</span><span><i style={{ backgroundColor: STOCK_COLORS.overstock }} />Overstock</span></div>
    <footer className="network-attribution">© OpenStreetMap contributors <span>·</span> Demo routes are schematic</footer>
  </section>;
}
