## A preset shell can mark a pane unplaced even though its nested Container draws it
- where: src/react/focus/usePublishGeometry.ts:372 (usePublishGeometry)
- scenario: Render a root Zone with a nested Container for the same root ID and let that Container render a store-created child through chrome. The Zone does not see the child in its own JSX child registry and reports it as undrawn. Both publishers share the same owner, so both can write the same exclusion entry. When the outer Zone publishes after the inner Container, useGeometrySource().isPlaced(child) returns false even though the inner Container has put the child on screen and published its rect. Refresh order can reverse the answer without changing the layout.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: shared ownership permits competing exclusion writes
- confidence: sure

## Published geometry stays at its old position when preceding page content grows
- where: src/react/focus/usePublishGeometry.ts:247 (usePublishGeometry)
- scenario: Put a placed Container below a normal-flow header containing an image whose height becomes known when it loads. The root and its panes move down, but the root keeps its border-box size, no observed ancestor attribute changes, and neither the window nor any scroller moves. The published page rects remain at the old coordinates until an unrelated refresh. A consumer reading useGeometrySource().rectOf sees stale positions after the rendered layout has moved.
- evidence: read
- severity: low
- size: design
- cause: position changes need neither a resize nor an observed mutation
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 2 findings, files read: 6 -->
