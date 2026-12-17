## A concealed view can leave its unplaced list in the focus registry after unmounting
- where: src/react/focus/usePublishGeometry.ts:298 (usePublishGeometry)
- scenario: A mounted root with a capacity-limited grid publishes unplaced children, then a host applies display:none and the geometry refresh runs. The hook drops the root origin and clears its local unplaced ownership pointer, but leaves the registry entry. Unmount the renderer while the root remains registered and the cleanup cannot remove that entry. The geometry source still rejects those children as explicitly unplaced when the view that supplied that information is gone.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unplaced ownership cleared without removing the owned entry
- confidence: sure

## A hidden duplicate root can supply coordinates for the visible view
- where: src/react/focus/usePublishGeometry.ts:269 (usePublishGeometry)
- scenario: An app keeps two Containers for one root mounted and uses visibility:hidden to switch between views at different screen positions. The hidden view still has a nonzero bounding box, so it can take ownership of the root and publish its children's positions. Directional navigation can then score the visible pane using the hidden copy's coordinates because the DOM visibility check finds the visible wrapper with the same ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a nonzero box is treated as sufficient evidence of visibility
- confidence: sure

## Resizing a bounded shelf while a height-sized pane is unplaced changes the pane's width
- where: src/react/measure.tsx:91 (unplacedMeasureWidth)
- scenario: A bounded shelf places a 120px-wide pane with hints.sizing.h set to content in a 300px viewport. Shrink the viewport height until the pane is unplaced, then increase the viewport width to 400px while keeping it too short. The hidden probe now measures at 220px. The shelf uses the measured width as the next packed width, so restoring the viewport height brings back a 220px pane whose content and declared width never changed.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: the probe applies the full viewport width delta to every placement
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 5 -->
