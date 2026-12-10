import { EffectComposer, SelectiveBloom } from '@react-three/postprocessing';

export function Effects({ lowQuality }: { lowQuality: boolean }) {
  if (lowQuality) return null;
  return (
    <EffectComposer multisampling={0}>
      <SelectiveBloom luminanceThreshold={0.35} luminanceSmoothing={0.12} intensity={0.75} mipmapBlur />
    </EffectComposer>
  );
}
