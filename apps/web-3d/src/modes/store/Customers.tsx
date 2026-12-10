import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

const shopperPositions: [number, number, number][] = [
  [-5.2, 0.35, -4.1], [-1.5, 0.35, -2.1], [3.8, 0.35, 0.1],
  [-3.5, 0.35, 2.1], [2.3, 0.35, 4.1], [5.2, 0.35, 6.1],
];

export function Customers({ disabled }: { disabled: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const mesh = useMemo(() => {
    const geometry = new THREE.CapsuleGeometry(0.13, 0.35, 3, 6);
    const material = new THREE.MeshStandardMaterial({ color: '#7C8E95', roughness: 0.75 });
    return { geometry, material };
  }, []);
  const matrices = useMemo(() => shopperPositions.map(([x, y, z], index) => {
    const object = new THREE.Object3D();
    object.position.set(x, y, z);
    object.rotation.z = index % 2 === 0 ? 0.08 : -0.08;
    object.updateMatrix();
    return object.matrix.clone();
  }), []);

  useEffect(() => {
    if (!ref.current) return;
    matrices.forEach((matrix, index) => ref.current?.setMatrixAt(index, matrix));
    ref.current.instanceMatrix.needsUpdate = true;
  }, [matrices]);

  useEffect(() => () => {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }, [mesh]);

  if (disabled) return null;
  return (
    <instancedMesh ref={ref} args={[mesh.geometry, mesh.material, matrices.length]} dispose={null} />
  );
}
