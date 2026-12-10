import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getDemandHeatColor } from '../../lib/colors';

interface FloorProps {
  heatmap: boolean;
  aisleIntensity: number[];
}

export function Floor({ heatmap, aisleIntensity }: FloorProps) {
  const positions = useMemo(() => aisleIntensity.map((_, aisle) => (aisle - 3.5) * 2.05), [aisleIntensity]);
  const colors = useMemo(() => aisleIntensity.map((intensity) => new THREE.Color(getDemandHeatColor(intensity))), [aisleIntensity]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]} receiveShadow>
        <planeGeometry args={[17.5, 19.5]} />
        <meshStandardMaterial color="#d9e3d6" roughness={0.92} />
      </mesh>
      {heatmap && <HeatStrips positions={positions} colors={colors} />}
      <mesh position={[0, -0.06, -9.45]}>
        <boxGeometry args={[17, 0.08, 0.08]} />
        <meshStandardMaterial color="#90a890" />
      </mesh>
      <mesh position={[0, -0.06, 9.45]}>
        <boxGeometry args={[17, 0.08, 0.08]} />
        <meshStandardMaterial color="#90a890" />
      </mesh>
      <mesh position={[-8.45, -0.06, 0]}>
        <boxGeometry args={[0.08, 0.08, 19]} />
        <meshStandardMaterial color="#90a890" />
      </mesh>
    </group>
  );
}

function HeatStrips({ positions, colors }: { positions: number[]; colors: THREE.Color[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (!ref.current) return;
    const matrix = new THREE.Matrix4();
    positions.forEach((z, index) => {
      matrix.makeTranslation(0, -0.105, z);
      ref.current?.setMatrixAt(index, matrix);
      ref.current?.setColorAt(index, colors[index]);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [colors, positions]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, positions.length]}>
      <boxGeometry args={[16.3, 0.018, 1.7]} />
      <meshStandardMaterial vertexColors transparent opacity={0.58} roughness={0.85} />
    </instancedMesh>
  );
}
