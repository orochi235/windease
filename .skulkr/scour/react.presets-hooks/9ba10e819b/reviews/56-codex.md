## An empty flow view can take geometry ownership from a view that renders children
- where: src/react/focus/usePublishGeometry.ts:334 (usePublishGeometry)
- scenario: Render a flow root with a chrome map in one Container, then mount another Container for that root without chrome to use its layout or overlay. The second Container renders no child wrappers, but flow mode sets drawn to true and the newly drawn branch replaces the live owner. The first view's flow measurement loses ownership and its child rects disappear, even though its panes are still displayed.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: layout mode substitutes for rendered child presence
- confidence: sure

## CSS visibility changes driven by data attributes leave stale pane rects
- where: src/react/focus/usePublishGeometry.ts:229 (usePublishGeometry)
- scenario: Use a preset zone with a placed panel whose CSS is `[data-state="closed"] .my-panel { visibility: hidden }`. A parent widget changes its data-state attribute outside React, while the zone and pane keep the same dimensions. The attribute filter skips the change, and there is no scroll or resize to refresh the registry. useGeometrySource().rectOf continues returning the hidden pane until another event forces a measurement.
- evidence: read
- severity: low
- size: line
- cause: fixed attribute filter ignores CSS selector inputs
- confidence: sure

## Nested renderers that share an owner can publish contradictory placement exclusions
- where: src/react/focus/usePublishGeometry.ts:373 (usePublishGeometry)
- scenario: Mount a Zone around a Container for the same root ID, with store-created children that the inner Container renders through its chrome map. The outer Zone counts those children as undrawn because they have neither declarative registrations nor outer imperative chrome. The two hooks share the same owner, and either can write unplaced for the root. When the outer hook publishes last it marks the inner view's visible children unplaced, even while their rects are present. isPlaced then returns false for those panes.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: shared owner has competing exclusion writers
- confidence: likely

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 6 -->
