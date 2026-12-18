## A standalone member's geometry stays stale when its element resizes
- where: src/react/focus/usePublishGeometry.ts:262 (usePublishGeometry)
- scenario: Mount a Container for a member directly in a resizable CSS grid, with a fixed logical viewport and a right border that moves when a neighboring track grows. If changing the grid also moves the member's origin, its children's page rectangles keep the old origin until a separate geometry refresh. The member has no placing renderer above it and its own element is skipped by the resize observer solely because the node has a store parent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize observation gated on store root status
- confidence: sure

## A pane assigned to no shadow slot still gets a focus rectangle
- where: src/react/focus/usePublishGeometry.ts:106 (scrolledSlots), src/react/focus/usePublishGeometry.ts:449 (usePublishGeometry)
- scenario: Put a placed preset pane under a shadow host with a named slot, as in the shadow-scroll setup in src/react/Container.root-origin.test.tsx. Rename or remove the slot while the pane keeps its slot attribute and the strategy still places it. The pane disappears from the composed tree. The registry refresh runs, but the slot scan never visits the unassigned light-DOM pane to mark it hidden. The publisher treats the missing offset as zero and returns a page rectangle for the disappeared pane. A matched pane hidden with display:none has its rectangle withdrawn.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing composed slot treated as visible
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 2 findings, files read: 6 -->
