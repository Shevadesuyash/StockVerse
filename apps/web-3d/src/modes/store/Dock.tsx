import { Html } from '@react-three/drei';

export function Dock() {
  return (
    <group>
      <mesh position={[-2.28, 1.18, -9.12]} castShadow>
        <boxGeometry args={[0.35, 2.36, 0.34]} />
        <meshStandardMaterial color="#d6c9b5" roughness={0.84} />
      </mesh>
      <mesh position={[2.28, 1.18, -9.12]} castShadow>
        <boxGeometry args={[0.35, 2.36, 0.34]} />
        <meshStandardMaterial color="#d6c9b5" roughness={0.84} />
      </mesh>
      <mesh position={[0, 2.38, -9.12]}>
        <boxGeometry args={[4.9, 0.28, 0.34]} />
        <meshStandardMaterial color="#d6c9b5" roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.15, -9.08]}>
        <boxGeometry args={[4.15, 2.04, 0.12]} />
        <meshStandardMaterial color="#466268" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.02, -9.85]} receiveShadow>
        <boxGeometry args={[4.8, 0.08, 1.45]} />
        <meshStandardMaterial color="#9ba99c" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.08, -9.1]}>
        <boxGeometry args={[3.7, 0.12, 0.8]} />
        <meshStandardMaterial color="#697a70" roughness={0.8} />
      </mesh>
      <Html position={[0, 2.72, -9.08]} center distanceFactor={11}>
        <div className="dock-sign"><span>RECEIVING</span><small>DOCK 01 · WEST HUB</small></div>
      </Html>
    </group>
  );
}
