import { Canvas } from '@react-three/fiber';
import { Perf } from 'r3f-perf';
import { Suspense } from 'react';
import * as THREE from 'three';
import type { DemoSeed, DemoStore, SimulationState } from '../../demo/types';
import { Scene } from './Scene';

interface StoreCanvasProps {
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

export function StoreCanvas(props: StoreCanvasProps) {
  return (
    <Canvas
      shadows={!props.lowQuality}
      dpr={props.lowQuality ? [1, 1.25] : [1, 2]}
      frameloop="demand"
      camera={{ position: [16, 15, 21], fov: 37, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <Suspense fallback={null}>
        <Scene {...props} />
      </Suspense>
      {import.meta.env.DEV && <Perf position="top-left" />}
    </Canvas>
  );
}
