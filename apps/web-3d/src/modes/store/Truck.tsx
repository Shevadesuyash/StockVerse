import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { DemoOrder, DemoSeed, SimulationState } from '../../demo/types';
import { getShelfPosition } from '../../lib/shelfLayout';

interface TruckFleetProps {
  seed: DemoSeed;
  simulation: SimulationState;
  storeId: string;
  speed: number;
  lowQuality: boolean;
}

interface TruckAssets {
  cargo: THREE.BoxGeometry;
  chassis: THREE.BoxGeometry;
  cabin: THREE.BoxGeometry;
  glass: THREE.BoxGeometry;
  wheel: THREE.CylinderGeometry;
  carton: THREE.BoxGeometry;
  lightbar: THREE.BoxGeometry;
  dockGuide: THREE.BoxGeometry;
  cargoMaterial: THREE.MeshStandardMaterial;
  chassisMaterial: THREE.MeshStandardMaterial;
  cabinMaterial: THREE.MeshStandardMaterial;
  glassMaterial: THREE.MeshStandardMaterial;
  wheelMaterial: THREE.MeshStandardMaterial;
  cartonMaterial: THREE.MeshStandardMaterial;
  lightbarMaterial: THREE.MeshStandardMaterial;
  dockGuideMaterial: THREE.MeshBasicMaterial;
}

export function TruckFleet({ seed, simulation, storeId, speed, lowQuality }: TruckFleetProps) {
  const activeOrders = simulation.orders.filter((order) => order.storeId === storeId && (
    order.status === 'in_transit' || (order.status === 'delivered' && order.arrivalDay === simulation.day)
  ));
  const groups = useMemo(() => {
    const byTruck = new Map<string, DemoOrder[]>();
    for (const order of activeOrders) byTruck.set(order.truckId, [...(byTruck.get(order.truckId) ?? []), order]);
    return Array.from(byTruck, ([truckId, orders]) => ({ truckId, orders }));
  }, [activeOrders]);
  const assets = useMemo(createTruckAssets, []);
  const { invalidate } = useThree();

  useEffect(() => () => {
    assets.cargo.dispose(); assets.chassis.dispose(); assets.cabin.dispose(); assets.glass.dispose(); assets.wheel.dispose(); assets.carton.dispose(); assets.lightbar.dispose(); assets.dockGuide.dispose();
    assets.cargoMaterial.dispose(); assets.chassisMaterial.dispose(); assets.cabinMaterial.dispose(); assets.glassMaterial.dispose(); assets.wheelMaterial.dispose(); assets.cartonMaterial.dispose(); assets.lightbarMaterial.dispose(); assets.dockGuideMaterial.dispose();
  }, [assets]);

  return (
    <group>
      {groups.map((group, index) => (
        <TruckModel key={group.truckId} {...group} groupIndex={index} seed={seed} speed={speed} lowQuality={lowQuality} assets={assets} invalidate={invalidate} />
      ))}
    </group>
  );
}

function TruckModel({
  truckId, orders, groupIndex, seed, speed, lowQuality, assets, invalidate,
}: {
  truckId: string;
  orders: DemoOrder[];
  groupIndex: number;
  seed: DemoSeed;
  speed: number;
  lowQuality: boolean;
  assets: TruckAssets;
  invalidate: () => void;
}) {
  const truckRef = useRef<THREE.Group>(null);
  const cartonsRef = useRef<THREE.InstancedMesh>(null);
  const progress = useRef(0);
  const previousPhase = useRef<'in_transit' | 'delivered' | null>(null);
  const previousOrderCount = useRef(orders.length);
  const scratch = useMemo(() => ({
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    scale: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    matrix: new THREE.Matrix4(),
  }), []);
  const phase = orders.some((order) => order.status === 'delivered') ? 'delivered' : 'in_transit';
  const cartons = useMemo(() => {
    const quantity = lowQuality ? 4 : 12;
    return Array.from({ length: Math.min(quantity, orders.length * (lowQuality ? 1 : 2)) }, (_, index) => {
      const order = orders[index % orders.length];
      const skuIndex = Math.max(0, seed.skus.findIndex((sku) => sku.id === order.sku));
      return { order, skuIndex, sku: seed.skus[skuIndex], cartonIndex: index };
    });
  }, [lowQuality, orders, seed.skus]);

  useEffect(() => {
    if (previousPhase.current !== phase || previousOrderCount.current !== orders.length) {
      previousPhase.current = phase;
      previousOrderCount.current = orders.length;
      progress.current = 0;
      invalidate();
    }
  }, [invalidate, phase, truckId, orders.length]);

  useEffect(() => {
    const mesh = cartonsRef.current;
    if (!mesh) return;
    mesh.count = cartons.length;
    cartons.forEach((item, index) => {
      mesh.setColorAt(index, new THREE.Color(item.sku.color));
      scratch.position.set(-0.35 + (index % 4) * 0.22, 1.02 + Math.floor(index / 4) * 0.2, -0.16 - Math.floor(index / 4) * 0.16);
      scratch.scale.set(1, 1, 1);
      scratch.matrix.compose(scratch.position, scratch.quaternion, scratch.scale);
      mesh.setMatrixAt(index, scratch.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [cartons, scratch]);

  useFrame((state, delta) => {
    const group = truckRef.current;
    const cargo = cartonsRef.current;
    if (!group || !cargo) return;
    const finalProgress = 0.76;
    const isAnimating = progress.current < 1;
    if (isAnimating) progress.current = Math.min(1, progress.current + delta * speed / finalProgress);
    const eased = progress.current * progress.current * (3 - 2 * progress.current);
    const startZ = -15;
    const dockZ = -10.28 - groupIndex * 1.45;
    const truckZ = phase === 'in_transit' ? THREE.MathUtils.lerp(startZ, dockZ, eased) : dockZ;
    group.position.set(0.25 * groupIndex, 0, truckZ);
    group.rotation.y = 0;

    cartons.forEach((item, index) => {
      const column = index % 4;
      const row = Math.floor(index / 4);
      if (phase === 'in_transit') {
        scratch.position.set(-0.34 + column * 0.22 + 0.25 * groupIndex, 1.03 + row * 0.19, truckZ - 0.34 - row * 0.15);
      } else {
        const shelf = getShelfPosition(item.skuIndex);
        const cartonOffset = (column - 1.5) * 0.08;
        scratch.position.set(0.25 * groupIndex + cartonOffset, 1.03 + row * 0.19, dockZ - 0.42 - row * 0.14);
        scratch.target.set(shelf.x + cartonOffset, 0.72 + row * 0.08, shelf.z + 0.34);
        scratch.position.lerp(scratch.target, eased);
        scratch.position.y += Math.sin(eased * Math.PI) * 0.8;
      }
      scratch.scale.set(1, 1, 1);
      scratch.matrix.compose(scratch.position, scratch.quaternion, scratch.scale);
      cargo.setMatrixAt(index, scratch.matrix);
    });
    if (phase === 'delivered' && progress.current >= 1) cargo.count = 0;
    cargo.instanceMatrix.needsUpdate = true;
    if (isAnimating) state.invalidate();
  });

  return (
    <group>
      <group ref={truckRef}>
        <mesh geometry={assets.chassis} material={assets.chassisMaterial} position={[0, 0.42, -0.24]} castShadow={!lowQuality} dispose={null} />
        <mesh geometry={assets.cargo} material={assets.cargoMaterial} position={[0, 0.92, -0.55]} castShadow={!lowQuality} dispose={null} />
        <mesh geometry={assets.cabin} material={assets.cabinMaterial} position={[0, 0.88, 0.45]} castShadow={!lowQuality} dispose={null} />
        <mesh geometry={assets.glass} material={assets.glassMaterial} position={[0, 0.98, 0.86]} dispose={null} />
        <TruckWheels assets={assets} />
        <mesh geometry={assets.lightbar} material={assets.lightbarMaterial} position={[0, 1.4, -0.55]} dispose={null} />
      </group>
      <instancedMesh ref={cartonsRef} args={[assets.carton, assets.cartonMaterial, Math.max(1, cartons.length)]} castShadow={!lowQuality} dispose={null}>
      </instancedMesh>
      <group position={[0.25 * groupIndex, 0, -10.2]}>
        <mesh geometry={assets.dockGuide} material={assets.dockGuideMaterial} position={[0, 0.025, 0]} dispose={null} />
      </group>
    </group>
  );
}

function TruckWheels({ assets }: { assets: TruckAssets }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const positions = useMemo<[number, number, number][]>(() => [
    [-0.57, 0.28, -0.74], [0.57, 0.28, -0.74], [-0.57, 0.28, 0.5], [0.57, 0.28, 0.5],
  ], []);
  useEffect(() => {
    if (!ref.current) return;
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    const scale = new THREE.Vector3(1, 1, 1);
    positions.forEach(([x, y, z], index) => {
      matrix.compose(new THREE.Vector3(x, y, z), rotation, scale);
      ref.current?.setMatrixAt(index, matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [positions]);
  return (
    <instancedMesh ref={ref} args={[assets.wheel, assets.wheelMaterial, positions.length]} dispose={null} />
  );
}

function createTruckAssets(): TruckAssets {
  return {
    cargo: new THREE.BoxGeometry(1.4, 0.72, 1.08),
    chassis: new THREE.BoxGeometry(1.15, 0.2, 1.8),
    cabin: new THREE.BoxGeometry(0.9, 0.7, 0.78),
    glass: new THREE.BoxGeometry(0.72, 0.32, 0.08),
    wheel: new THREE.CylinderGeometry(0.19, 0.19, 0.13, 10),
    carton: new THREE.BoxGeometry(0.19, 0.18, 0.18),
    lightbar: new THREE.BoxGeometry(0.58, 0.06, 0.04),
    dockGuide: new THREE.BoxGeometry(0.12, 0.05, 0.65),
    cargoMaterial: new THREE.MeshStandardMaterial({ color: '#77c294', roughness: 0.68 }),
    chassisMaterial: new THREE.MeshStandardMaterial({ color: '#43574d', roughness: 0.78 }),
    cabinMaterial: new THREE.MeshStandardMaterial({ color: '#f1c27c', roughness: 0.62 }),
    glassMaterial: new THREE.MeshStandardMaterial({ color: '#7fb8b5', metalness: 0.14, roughness: 0.25 }),
    wheelMaterial: new THREE.MeshStandardMaterial({ color: '#36423b', roughness: 0.95 }),
    cartonMaterial: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    lightbarMaterial: new THREE.MeshStandardMaterial({ color: '#eaf2da', emissive: '#9cc7a7', emissiveIntensity: 0.16 }),
    dockGuideMaterial: new THREE.MeshBasicMaterial({ color: '#ffc857', toneMapped: false }),
  };
}
