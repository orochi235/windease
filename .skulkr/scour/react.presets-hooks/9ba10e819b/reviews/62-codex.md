## Slot identity changes leave the placed-geometry registry stale
- where: src/react/focus/usePublishGeometry.ts:228 (usePublishGeometry)
- scenario: A mounted custom chrome component switches which existing element carries a child's data-node or data-placement-box marker, for example switching between a regular slot and a visible sticky slot without remounting either element. The publishing container does not render, and neither marker is in its observer filter. The old slot's visibility and scroll correction stay in the registry until an unrelated refresh, instead of following the new slot.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: line
- cause: the observer omits attributes used to identify slots
- confidence: sure

## A root's geometry stays at its old position after a sibling is inserted
- where: src/react/focus/usePublishGeometry.ts:254 (usePublishGeometry)
- scenario: A fixed-size Zone sits below a header in normal document flow. The header component inserts a banner through its own state update, shifting the Zone and its children without resizing them or re-rendering the Zone. The observer watches only attributes on the ancestors and size on the root, so useGeometrySource continues returning the pre-insertion coordinates until another refresh.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: position invalidation covers the publishing subtree and ancestor attributes but misses surrounding reflow
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 2 findings, files read: 6 -->
