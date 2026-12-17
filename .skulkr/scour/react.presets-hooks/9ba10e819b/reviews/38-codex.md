## A display-none member can replace the visible view's child geometry
- where: src/react/focus/usePublishGeometry.ts:298 (usePublishGeometry)
- scenario: Mount a visible view and a CSS display:none view of the same member container as separate Container instances under one GeometryProvider. The hidden view passes the non-root ownership check and publishes its child placements using the other view's origin or a zero origin. It can also mark a child unplaced. The hidden view should leave the visible view's child geometry and navigation eligibility alone.
- evidence: read
- severity: medium
- size: function
- cause: DOM visibility is applied only to root ownership
- confidence: sure

## Losing root ownership leaves a nested container's unplaced entries behind
- where: src/react/focus/usePublishGeometry.ts:300 (usePublishGeometry)
- scenario: Mount a Container whose chrome renders a nested group's Container, and give the group a layout that withholds a pane. Then mount a second view of the same root whose chrome does not mount a Container for that group. When the second view takes ownership, the old nested view drops its local unplaced reference and leaves the group's entry in the registry. Unmount the first view after that refresh and then unmount the second. The registry still retains the group's withheld pane IDs even though both views are gone.
- evidence: read
- severity: medium
- size: function
- cause: unplaced ownership is discarded before releasing the registry entry
- confidence: sure

## A measured block-flow zone drops its children's collapsed top margin
- where: src/react/measure.tsx:69 (MeasuredContent)
- scenario: Put a CSS-flow Zone with block display and hints.sizing.h set to content in a vertical strip. Give the zone a normal block child with a top margin, such as a heading, and leave the measurement wrapper unpadded. The inline display: inherit changes the measurement wrapper from flow-root to block, so the child's top margin collapses through the measurement wrapper. The zone is assigned only the measured box height even though the margin displaces that box inside the zone, and its lower content can be clipped.
- evidence: read
- severity: medium
- size: function
- cause: inherited block display removes the measurement formatting context
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 5 -->
