import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getShelfPosition, getProductPosition } from '../../lib/shelfLayout';
import { STOCK_COLORS, type StockStatus } from '../../lib/colors';
import type { ProductShape } from '../../demo/types';
import { SKU_COUNT, STOCK_CAPACITY } from '../../demo/seed';
import type { ShelfDatum } from './ShelfUnit';

interface ProductPlacement {
  position: [number, number, number];
  color: string;
  shape: ProductShape;
  status: StockStatus;
  unitIndex: number;
  skuId: string;
}

export function ProductInstances({ shelves }: { shelves: ShelfDatum[] }) {
  const placements = useMemo(() => shelves.flatMap((shelf) =>
    Array.from({ length: Math.max(0, Math.min(shelf.sku.capacity, shelf.onHand)) }, (_, unitIndex) => ({
      position: getProductPosition(shelf.skuIndex, unitIndex),
      color: STOCK_COLORS[shelf.status],
      shape: shelf.sku.shape,
      status: shelf.status,
      unitIndex,
      skuId: shelf.sku.id,
    })),
  ), [shelves]);

  return (
    <>
      {(['box', 'can', 'bottle'] as const).map((shape) => (
        <ProductShapeInstances key={shape} shape={shape} items={placements.filter((item) => item.shape === shape)} />
      ))}
    </>
  );
}

function ProductShapeInstances({ shape, items }: { shape: ProductShape; items: ProductPlacement[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => {
    if (shape === 'can') return new THREE.CylinderGeometry(0.052, 0.052, 0.15, 10);
    if (shape === 'bottle') return new THREE.CylinderGeometry(0.045, 0.06, 0.16, 8);
    return new THREE.BoxGeometry(0.115, 0.13, 0.11);
  }, [shape]);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: shape === 'can' ? 0.16 : 0.02 }), [shape]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const baseMatrices = useRef<THREE.Matrix4[]>([]);
  const visibleCount = useRef(items.length);
  const targetCount = useRef(items.length);

  useEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    targetCount.current = items.length;
    visibleCount.current = Math.min(visibleCount.current, items.length);
    baseMatrices.current.length = items.length;
    items.forEach((item, index) => {
      dummy.position.set(...item.position);
      dummy.scale.setScalar(item.status === 'critical' ? 1.025 : 1);
      dummy.rotation.set(0, (item.unitIndex % 3) * 0.06, 0);
      dummy.updateMatrix();
      baseMatrices.current[index] = dummy.matrix.clone();
      instanced.setMatrixAt(index, dummy.matrix);
      instanced.setColorAt(index, new THREE.Color(item.color));
    });
    instanced.count = Math.min(Math.ceil(visibleCount.current), items.length);
    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  }, [dummy, items]);

  useFrame((state, delta) => {
    const instanced = mesh.current;
    if (!instanced || Math.abs(targetCount.current - visibleCount.current) < 0.01) return;
    const change = delta * 24;
    visibleCount.current += Math.sign(targetCount.current - visibleCount.current) * Math.min(change, Math.abs(targetCount.current - visibleCount.current));
    instanced.count = Math.ceil(visibleCount.current);
    visibleCount.current = Math.min(visibleCount.current, items.length);
    const lastIndex = Math.floor(visibleCount.current);
    const fraction = visibleCount.current - lastIndex;
    if (lastIndex < items.length && fraction > 0.01 && baseMatrices.current[lastIndex]) {
      baseMatrices.current[lastIndex].decompose(dummy.position, dummy.quaternion, dummy.scale);
      dummy.scale.multiplyScalar(fraction);
      dummy.updateMatrix();
      instanced.setMatrixAt(lastIndex, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
    state.invalidate();
  });

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  return (
    <instancedMesh ref={mesh} args={[geometry, material, SKU_COUNT * STOCK_CAPACITY]} castShadow receiveShadow frustumCulled={false} dispose={null}>
    </instancedMesh>
  );
}

export function CriticalGlows({ shelves, lowQuality }: { shelves: ShelfDatum[]; lowQuality: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const { invalidate } = useThree();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    const instanced = mesh.current;
    if (!instanced) return;
    instanced.count = shelves.length;
    shelves.forEach((shelf, index) => {
      const position = getShelfPosition(shelf.skuIndex);
      dummy.position.set(position.x, position.y + 0.78, position.z + 0.25);
      dummy.scale.set(0.45, 0.16, 0.28);
      dummy.updateMatrix();
      instanced.setMatrixAt(index, dummy.matrix);
      instanced.setColorAt(index, new THREE.Color('#FF5A5F'));
    });
    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    startedAt.current = null;
    invalidate();
  }, [dummy, invalidate, shelves]);

  useFrame((state) => {
    if (lowQuality || shelves.length === 0 || !mesh.current) return;
    startedAt.current ??= state.clock.elapsedTime;
    const pulse = 0.88 + (Math.sin((state.clock.elapsedTime - startedAt.current) * 3.2) + 1) * 0.12;
    shelves.forEach((shelf, index) => {
      const position = getShelfPosition(shelf.skuIndex);
      dummy.position.set(position.x, shelf.onHand === 0 ? 1.8 : 1.73, position.z + 0.25);
      dummy.scale.set(0.45 * pulse, 0.16 * pulse, 0.28 * pulse);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(index, dummy.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    invalidate();
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, SKU_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial color="#FF5A5F" emissive="#FF5A5F" emissiveIntensity={1.6} toneMapped={false} roughness={0.25} />
    </instancedMesh>
  );
}
