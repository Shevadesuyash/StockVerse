import { ContactShadows, Environment, Html, Lightformer } from '@react-three/drei';
import { Select, Selection } from '@react-three/postprocessing';
import { useMemo } from 'react';
import { getStockStatus } from '../../lib/colors';
import { getShelfPosition } from '../../lib/shelfLayout';
import { averageDemand, forecastSku } from '../../lib/forecast';
import { getStock } from '../../demo/simulator';
import type { DemoSeed, DemoStore, SimulationState } from '../../demo/types';
import { CameraRig } from './CameraRig';
import { Customers } from './Customers';
import { Dock } from './Dock';
import { Effects } from './Effects';
import { Floor } from './Floor';
import { CriticalGlows, ProductInstances } from './ProductInstances';
import { TruckFleet } from './Truck';
import { ShelfUnit, type ShelfDatum } from './ShelfUnit';

interface SceneProps {
  seed: DemoSeed;
  store: DemoStore;
  simulation: SimulationState;
  visibleSkuIds: Set<string>;
  heatmap: boolean;
  lowQuality: boolean;
  speed: number;
  hoveredSku: string | null;
  onHover: (sku: string | null) => void;
  onSelect: (sku: string) => void;
}

export function Scene({ seed, store, simulation, visibleSkuIds, heatmap, lowQuality, hoveredSku, speed, onHover, onSelect }: SceneProps) {
  const shelves = useMemo<ShelfDatum[]>(() => seed.skus.flatMap((sku, skuIndex) => {
    if (!visibleSkuIds.has(sku.id)) return [];
    const stock = getStock(seed, simulation, store.id, sku.id);
    const demand = averageDemand(seed, sku, store.id, simulation.day);
    const forecast = forecastSku(seed, sku, simulation.day, 14);
    const forecastDemand = forecast.reduce((sum, point) => sum + point.demand, 0) / forecast.length;
    return [{
      sku,
      skuIndex,
      onHand: stock.onHand,
      daysOfCover: demand <= 0 ? 0 : stock.onHand / demand,
      demand,
      intensity: Math.min(1, forecastDemand / 7),
      status: getStockStatus(stock.onHand, stock.capacity, demand),
    }];
  }), [seed, simulation, store.id, visibleSkuIds]);
  const aisleIntensity = useMemo(() => Array.from({ length: 8 }, (_, aisle) => {
    const inAisle = shelves.filter((shelf) => Math.floor(shelf.skuIndex / 10) === aisle);
    return inAisle.length ? inAisle.reduce((sum, shelf) => sum + shelf.intensity, 0) / inAisle.length : 0;
  }), [shelves]);

  return (
    <>
      <color attach="background" args={['#d9e5df']} />
      <ambientLight intensity={0.68} color="#e9f2ee" />
      <hemisphereLight args={['#fff4dd', '#94a596', 1.15]} />
      <Environment resolution={32}>
        <Lightformer intensity={2} color="#fff1d6" position={[-5, 8, 6]} scale={[12, 8, 1]} />
        <Lightformer intensity={1.2} color="#d8e9ff" position={[7, 5, -5]} scale={[10, 6, 1]} />
      </Environment>
      <directionalLight position={[-5, 12, 8]} intensity={2.4} color="#ffe0ad" castShadow={!lowQuality} shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[8, 8, -7]} intensity={0.9} color="#d6e7ff" />
      <Floor heatmap={heatmap} aisleIntensity={aisleIntensity} />
      {!lowQuality && <ContactShadows position={[0, -0.09, 0]} opacity={0.34} scale={19} blur={2.4} far={6} resolution={512} />}
      <Diorama />
      <Dock />
      <ShelfUnit shelves={shelves} heatmap={heatmap} hoveredSku={hoveredSku} onHover={onHover} onSelect={onSelect} />
      <ProductInstances shelves={shelves} />
      <TruckFleet seed={seed} simulation={simulation} storeId={store.id} speed={speed} lowQuality={lowQuality} />
      <Selection>
        {!lowQuality && <Select enabled={shelves.some((shelf) => shelf.status === 'critical')}>
          <CriticalGlows shelves={shelves.filter((shelf) => shelf.status === 'critical')} lowQuality={lowQuality} />
        </Select>}
        <Effects lowQuality={lowQuality} />
      </Selection>
      <Customers disabled={lowQuality} />
      <Html position={[-7.45, 0.25, -8.3]} distanceFactor={12}>
        <div className="store-sign"><span>STOCKVERSE</span><small>{store.name.toUpperCase()} · {store.city.toUpperCase()}</small></div>
      </Html>
      <CameraRig />
    </>
  );
}

function Diorama() {
  return (
    <group>
      <mesh position={[-5.5, 1.25, -9.2]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 2.7, 0.18]} />
        <meshStandardMaterial color="#f4efe4" roughness={0.9} />
      </mesh>
      <mesh position={[5.5, 1.25, -9.2]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 2.7, 0.18]} />
        <meshStandardMaterial color="#f4efe4" roughness={0.9} />
      </mesh>
      <mesh position={[8.45, 1.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.18, 2.7, 18.5]} />
        <meshStandardMaterial color="#ede8dc" roughness={0.9} />
      </mesh>
      <Entrance />
      <Checkouts />
    </group>
  );
}

function Entrance() {
  return (
    <group position={[0, 0, 9.3]}>
      <mesh position={[-0.75, 1.25, 0]}>
        <boxGeometry args={[0.12, 2.5, 0.24]} />
        <meshStandardMaterial color="#f7f4ec" />
      </mesh>
      <mesh position={[0.75, 1.25, 0]}>
        <boxGeometry args={[0.12, 2.5, 0.24]} />
        <meshStandardMaterial color="#f7f4ec" />
      </mesh>
      <mesh position={[0, 2.47, 0]}>
        <boxGeometry args={[1.6, 0.14, 0.24]} />
        <meshStandardMaterial color="#f7f4ec" />
      </mesh>
      <mesh position={[0, 0.95, -0.02]}>
        <boxGeometry args={[1.35, 1.9, 0.04]} />
        <meshStandardMaterial color="#8fb6b2" transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

function Checkouts() {
  const position = getShelfPosition(0);
  return (
    <group position={[position.x - 1.05, 0, 7.2]}>
      {[0, 1, 2].map((index) => (
        <group key={index} position={[index * 1.25, 0, 0]}>
          <mesh position={[0, 0.48, 0]} castShadow>
            <boxGeometry args={[0.9, 0.85, 0.62]} />
            <meshStandardMaterial color={index === 1 ? '#bfd0ca' : '#d8c7ae'} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.94, 0]}>
            <boxGeometry args={[1.0, 0.08, 0.7]} />
            <meshStandardMaterial color="#f4ede0" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
