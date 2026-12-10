export function Dock() {
  return (
    <group position={[0, 0, 9.2]}>
      <mesh position={[0, 1.7, 0]}>
        <boxGeometry args={[3.6, 3.1, 0.24]} />
        <meshStandardMaterial color="#b6c3b2" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.78, 0.18]}>
        <boxGeometry args={[2.4, 1.55, 0.16]} />
        <meshStandardMaterial color="#566d72" roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.62, 0.29]}>
        <boxGeometry args={[2.4, 0.08, 0.08]} />
        <meshStandardMaterial color="#e6a55b" />
      </mesh>
      <mesh position={[-1.35, 0.35, 0.35]}>
        <boxGeometry args={[0.4, 0.4, 0.4]} />
        <meshStandardMaterial color="#c58d5c" />
      </mesh>
      <mesh position={[1.35, 0.35, 0.35]}>
        <boxGeometry args={[0.4, 0.4, 0.4]} />
        <meshStandardMaterial color="#d4a16d" />
      </mesh>
    </group>
  );
}
