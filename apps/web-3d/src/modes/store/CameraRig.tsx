import { OrbitControls } from '@react-three/drei';

export function CameraRig() {
  return (
    <OrbitControls
      makeDefault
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
