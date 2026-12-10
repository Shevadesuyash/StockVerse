---
name: maplibre-network-view
description: Implement the MapLibre network map showing hubs, stores, routes and animated trucks.
---
- Use a free tile style or a locally configured style; no API keys committed.
- Markers colored by aggregate stock health; route lines as GeoJSON line layers.
- Animate trucks by interpolating along route geometry with requestAnimationFrame.
- Keep OSM attribution visible.
- Selecting a store triggers a camera fly-in then switches app mode to Store.
