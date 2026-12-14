## Cancelling a cross-container preview can erase the dragged pane's focus geometry
- where: src/react/focus/usePublishGeometry.ts:219 (usePublishGeometry)
- scenario: Drag a pane from one store-driven Container over another Container that previews its insertion, then cancel. The target publishes a rect for the same ID and overwrites the source rect. If the source's effect runs first on cancel, it sees the ID in the registry and reuses its cached rect without writing it back. The target then removes its preview rect. The pane is back at its original location but is missing from keyboard navigation until its source publishes again.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: prospective placement shares the live pane's registry key
- confidence: sure

## Geometry deduplication can keep a pane on the wrong side of the keyboard navigation cutoff
- where: src/react/focus/usePublishGeometry.ts:35 (sameOrigin)
- scenario: Drag a split or strip seam so a pane shrinks from 1.2 screen pixels wide to 0.8 while the other dimensions and origin stay fixed. The 0.5-pixel equality tolerance keeps the old rect even though the new width crosses the 1-pixel cutoff in hasNavigableRect. Tab navigation still includes the pane. Reversing the resize can leave the expanded pane out of the tab ring.
- evidence: read
- severity: low
- fix:
- size: line
- cause: approximate geometry equality ignores the navigability cutoff
- confidence: sure

## A root moved by another component can keep stale coordinates indefinitely
- where: src/react/focus/usePublishGeometry.ts:114 (usePublishGeometry)
- scenario: Put two fixed-size workspace roots side by side and open an in-flow sidebar whose own component holds its open state. The sidebar moves one root while leaving its width and height unchanged. The root and its children can retain their old coordinates because the root component does not commit, the resize observer has no size change, and no scroll or window resize occurs. Directional focus still scores the children at their old positions.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts, src/react/focus/FocusProvider.tsx
- size: function
- cause: root position refresh depends on its own React commit or a size or viewport event
- confidence: sure

## A content-sized panel keeps its old height when only shell padding changes
- where: src/react/measure.tsx:32 (MeasuredContent)
- scenario: Render a Panel in a vertical strip with hints.sizing.h set to 'content' and a fixed-height child. Toggle the Panel's vertical padding from 2px to 12px without changing the child or its width. The adapter adds the shell padding when the inner measurement box reports a resize, but that box keeps the same dimensions and the effect stays bound to the same observer. The strip keeps reserving the old height until something resizes the inner box.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: natural size includes shell metrics but observes only the inner box
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

`src/react/presets.tsx` is absent from the frozen commit. Commit `4bf2f1c` moved its implementation into `src/react/presets/`.

<!-- done: 4 findings, files read: 4 -->
