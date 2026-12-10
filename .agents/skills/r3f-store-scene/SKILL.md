---
name: r3f-store-scene
description: Build and modify the procedural 3D retail store scene with React Three Fiber, using InstancedMesh and the project's art direction and performance budget.
---
## When to use
Any change under apps/web-3d/src/modes/store.

## Rules
- Use InstancedMesh for products; never one <mesh> per product.
- Share geometries and materials via useMemo; dispose on unmount.
- Per-instance color via instanceColor; update with needsUpdate only when stock changes.
- Palette: healthy #3DDC97, low #FFC857, critical #FF5A5F (emissive pulse), overstock #4EA8DE.
- Use drei: OrbitControls (damping), Environment/Lightformer, ContactShadows, Html for labels, Outlines for hover.
- Postprocessing: bloom only on critical glow; respect Low Quality toggle.
- frameloop="demand" unless animating; invalidate() on state change.
- Keep draw calls under 150; check with r3f-perf in dev.

## Verify
pnpm typecheck && pnpm test && pnpm build, then open the dev server and confirm the scene renders and hover/click work.
