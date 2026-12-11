import { useEffect, useMemo, useRef } from 'react';
import { Html, Outlines } from '@react-three/drei';
import * as THREE from 'three';
import { getDemandHeatColor, getStockStatus, STOCK_COLORS, type StockStatus } from '../../lib/colors';
import { getShelfPosition } from '../../lib/shelfLayout';
import type { DemoSku } from '../../demo/types';
import { SKU_COUNT } from '../../demo/seed';

export interface ShelfDatum {
  sku: DemoSku;
  skuIndex: number;
  onHand: number;
  daysOfCover: number;
  demand: number;
  intensity: number;
  status: StockStatus;
}

interface ShelfUnitProps {
  shelves: ShelfDatum[];
  heatmap: boolean;
  hoveredSku: string | null;
  onHover: (sku: string | null) => void;
  onSelect: (sku: string) => void;
}

export function ShelfUnit({ shelves, heatmap, hoveredSku, onHover, onSelect }: ShelfUnitProps) {
  const shelfRef = useRef<THREE.InstancedMesh>(null);
  const boardsRef = useRef<THREE.InstancedMesh>(null);
  const emptyRef = useRef<THREE.InstancedMesh>(null);
  const tagRef = useRef<THREE.InstancedMesh>(null);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  const vector = useMemo(() => new THREE.Vector3(), []);
  const quaternion = useMemo(() => new THREE.Quaternion(), []);
  const scale = useMemo(() => new THREE.Vector3(), []);
  const emptyShelves = useMemo(() => shelves.filter((shelf) => shelf.onHand === 0), [shelves]);
  const hovered = shelves.find((shelf) => shelf.sku.id === hoveredSku);

  useEffect(() => {
    if (!shelfRef.current || !boardsRef.current || !emptyRef.current || !tagRef.current) return;
    shelfRef.current.count = shelves.length;
    boardsRef.current.count = shelves.length * 3;
    emptyRef.current.count = emptyShelves.length;
    tagRef.current.count = emptyShelves.length;
    shelves.forEach((shelf, index) => {
      const position = getShelfPosition(shelf.skuIndex);
      matrix.compose(new THREE.Vector3(position.x, position.y, position.z), quaternion, new THREE.Vector3(1, 1, 1));
      shelfRef.current!.setMatrixAt(index, matrix);
      shelfRef.current!.setColorAt(index, new THREE.Color(heatmap ? getDemandHeatColor(shelf.intensity) : '#95836C'));
      for (let board = 0; board < 3; board += 1) {
        const boardIndex = index * 3 + board;
        matrix.compose(
          new THREE.Vector3(position.x, 0.49 + board * 0.31, position.z + 0.17),
          quaternion,
          new THREE.Vector3(1, 1, 1),
        );
        boardsRef.current!.setMatrixAt(boardIndex, matrix);
      }
    });
    emptyShelves.forEach((shelf, index) => {
      const position = getShelfPosition(shelf.skuIndex);
      matrix.compose(new THREE.Vector3(position.x, position.y, position.z + 0.04), quaternion, new THREE.Vector3(1, 1, 1));
      emptyRef.current!.setMatrixAt(index, matrix);
      vector.set(position.x + 0.33, position.y + 0.56, position.z + 0.16);
      scale.set(0.18, 0.12, 0.025);
      matrix.compose(vector, quaternion, scale);
      tagRef.current!.setMatrixAt(index, matrix);
    });
    shelfRef.current.instanceMatrix.needsUpdate = true;
    boardsRef.current.instanceMatrix.needsUpdate = true;
    emptyRef.current.instanceMatrix.needsUpdate = true;
    tagRef.current.instanceMatrix.needsUpdate = true;
    if (shelfRef.current.instanceColor) shelfRef.current.instanceColor.needsUpdate = true;
  }, [emptyShelves, heatmap, matrix, quaternion, scale, shelves, vector]);

  return (
    <group>
      <instancedMesh
        ref={shelfRef}
        args={[undefined, undefined, SKU_COUNT]}
        castShadow
        receiveShadow
        onPointerMove={(event) => {
          event.stopPropagation();
          if (event.instanceId !== undefined) onHover(shelves[event.instanceId]?.sku.id ?? null);
        }}
        onPointerOut={(event) => { event.stopPropagation(); onHover(null); }}
        onClick={(event) => {
          event.stopPropagation();
          if (event.instanceId !== undefined) onSelect(shelves[event.instanceId]?.sku.id);
        }}
      >
        <boxGeometry args={[1.08, 1.26, 0.13]} />
        <meshStandardMaterial vertexColors roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={boardsRef} args={[undefined, undefined, SKU_COUNT * 3]} castShadow receiveShadow>
        <boxGeometry args={[1.12, 0.045, 0.48]} />
        <meshStandardMaterial color="#eadbc3" roughness={0.75} />
      </instancedMesh>
      <>
          <instancedMesh ref={emptyRef} args={[undefined, undefined, SKU_COUNT]}>
            <boxGeometry args={[1.08, 1.26, 0.13]} />
            <meshBasicMaterial color="#f2f2ef" wireframe transparent opacity={0.3} />
          </instancedMesh>
          <instancedMesh ref={tagRef} args={[undefined, undefined, SKU_COUNT]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color="#ff5a5f" />
          </instancedMesh>
      </>
      {hovered && <HoverOutline shelf={hovered} />}
      {shelves.map((shelf) => {
        const position = getShelfPosition(shelf.skuIndex);
        return (
          <Html key={`hit-${shelf.sku.id}`} position={[position.x, position.y, position.z + 0.12]} center transform distanceFactor={11}>
            <button
              className="shelf-hit-target"
              type="button"
              data-testid="shelf-hit"
              aria-label={`Inspect ${shelf.sku.name} shelf`}
              onPointerEnter={() => onHover(shelf.sku.id)}
              onPointerLeave={() => onHover(null)}
              onClick={(event) => { event.stopPropagation(); onSelect(shelf.sku.id); }}
            />
          </Html>
        );
      })}
      {emptyShelves.map((shelf) => {
        const position = getShelfPosition(shelf.skuIndex);
        return (
          <Html key={`price-${shelf.sku.id}`} position={[position.x + 0.33, position.y + 0.56, position.z + 0.18]} center distanceFactor={11}>
            <span className="empty-price-tag">${shelf.sku.unitPrice.toFixed(2)}</span>
          </Html>
        );
      })}
      {Array.from({ length: 8 }, (_, aisle) => (
        <Html key={aisle} position={[0, 2.15, (aisle - 3.5) * 2.05 - 0.65]} center distanceFactor={13}>
          <div className="aisle-label">AISLE {String(aisle + 1).padStart(2, '0')}</div>
        </Html>
      ))}
      {shelves.filter((shelf) => shelf.status === 'critical').slice(0, 8).map((shelf) => {
        const position = getShelfPosition(shelf.skuIndex);
        return (
          <Html key={`alert-${shelf.sku.id}`} position={[position.x, position.y + 0.86, position.z]} center distanceFactor={10}>
            <div className="critical-label">LOW · {shelf.sku.id}</div>
          </Html>
        );
      })}
    </group>
  );
}

function HoverOutline({ shelf }: { shelf: ShelfDatum }) {
  const position = getShelfPosition(shelf.skuIndex);
  return (
    <mesh position={[position.x, position.y, position.z + 0.015]}>
      <boxGeometry args={[1.14, 1.32, 0.18]} />
      <meshBasicMaterial color={STOCK_COLORS[getStockStatus(shelf.onHand, shelf.sku.capacity, shelf.demand)]} transparent opacity={0} />
      <Outlines thickness={3} color="#ffffff" angle={Math.PI / 5} />
    </mesh>
  );
}
