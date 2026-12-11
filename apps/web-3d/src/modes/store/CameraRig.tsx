import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import { useStockVerseStore } from '../../state/store';

const tourStops = [
  { position: [0, 9, 19] as const, target: [0, 0, 2] as const },
  { position: [-7, 6, 8] as const, target: [-6, 0, -3] as const },
  { position: [4, 6, 2] as const, target: [3, 0, -4] as const },
  { position: [0, 8, -16] as const, target: [0, 0, -9] as const },
  { position: [16, 15, 21] as const, target: [0, 0.2, 0] as const },
];

export function CameraRig() {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const active = useStockVerseStore((state) => state.cameraTourActive);
  const stop = useStockVerseStore((state) => state.stopCameraTour);
  const { camera, invalidate } = useThree();
  const elapsed = useRef(0);
  const tourStart = useRef<{ position: [number, number, number]; target: [number, number, number] } | null>(null);
  useEffect(() => {
    elapsed.current = 0;
    if (active) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const overview = tourStops[tourStops.length - 1];
        camera.position.set(overview.position[0], overview.position[1], overview.position[2]);
        controls.current?.target.set(overview.target[0], overview.target[1], overview.target[2]);
        controls.current?.update();
        stop();
        invalidate();
        return;
      }
      tourStart.current = {
        position: [camera.position.x, camera.position.y, camera.position.z],
        target: controls.current ? [controls.current.target.x, controls.current.target.y, controls.current.target.z] : [0, 0.2, 0],
      };
      invalidate();
    }
  }, [active, camera, invalidate, stop]);
  useFrame((_, delta) => {
    if (!active || !controls.current) return;
    elapsed.current += delta;
    const stopDuration = 2.6;
    const route = [tourStart.current ?? tourStops[0], ...tourStops];
    const segments = route.length - 1;
    const segment = Math.min(segments - 1, Math.floor(elapsed.current / stopDuration));
    const fraction = Math.min(1, (elapsed.current / stopDuration) - segment);
    const eased = fraction * fraction * (3 - 2 * fraction);
    const from = route[segment];
    const to = route[segment + 1];
    camera.position.set(
      from.position[0] + (to.position[0] - from.position[0]) * eased,
      from.position[1] + (to.position[1] - from.position[1]) * eased,
      from.position[2] + (to.position[2] - from.position[2]) * eased,
    );
    controls.current.target.set(
      from.target[0] + (to.target[0] - from.target[0]) * eased,
      from.target[1] + (to.target[1] - from.target[1]) * eased,
      from.target[2] + (to.target[2] - from.target[2]) * eased,
    );
    controls.current.update();
    invalidate();
    if (elapsed.current >= stopDuration * segments) stop();
  });
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!active}
      target={[0, 0.2, 0]}
      enableDamping
      dampingFactor={0.08}
      minDistance={9}
      maxDistance={29}
      minPolarAngle={0.25}
      maxPolarAngle={Math.PI / 2.12}
      maxAzimuthAngle={Math.PI / 1.25}
      minAzimuthAngle={-Math.PI / 1.25}
    />
  );
}
