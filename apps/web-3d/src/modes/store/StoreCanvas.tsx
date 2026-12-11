import { Canvas } from '@react-three/fiber';
import { Perf } from 'r3f-perf';
import { Suspense, useEffect } from 'react';
import { useThree } from '@react-three/fiber';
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
  paused: boolean;
}

export function StoreCanvas(props: StoreCanvasProps) {
  return (
    <Canvas
      shadows={!props.lowQuality}
      dpr={props.lowQuality ? [1, 1.25] : [1, 2]}
      frameloop={props.paused ? 'never' : 'demand'}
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
      <ResumeFrame paused={props.paused} />
      {import.meta.env.DEV && !props.paused && <Perf position="top-left" />}
    </Canvas>
  );
}

function ResumeFrame({ paused }: { paused: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => { if (!paused) invalidate(); }, [invalidate, paused]);
  return null;
}
