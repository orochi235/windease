## Changing an adjacent element's class can leave the hidden pane as the roving tab stop
- where: src/react/focus/visibility-watch.ts:9 (watchedNodes)
- scenario: A host places a toolbar just before the FocusProvider root and uses `.toolbar.is-closed + .windease-focus-root .editor { visibility: hidden }`. An imperative class toggle on the toolbar hides the current editor without resizing any box. The observer tracks the common parent's own attributes and child-list changes, so the toolbar's attribute change never triggers the visibility refresh that would update the tab stop.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: sibling attribute changes fall outside the observation scope
- confidence: sure

## Flow geometry misses transform animations on ancestors
- where: src/react/focus/useFlowGeometry.ts:216 (useFlowGeometry)
- scenario: A CSS-flow container sits under a wrapper with a translate keyframe animation and `animation-fill-mode: forwards`. Its children end up at new screen positions with the same sizes, no DOM mutation, and no scroll. The flow hook's CSS event listener sits on the container, outside the event path from the wrapper, so its published child rectangles keep their old positions until an unrelated refresh. Placed geometry already listens for the same event on the window.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: move listeners omit light-DOM ancestors
- confidence: sure

## A positioned wrapper's offset is dropped unless it has a CSS transform
- where: src/react/focus/placement-scroll.ts:79 (placementScroll)
- scenario: Give a custom placed renderer the same layout as the translated-wrapper fixture in src/react/Container.root-origin.test.tsx, but use a wrapper with `position: relative; left: 100px` and no transform. An absolute slot with strategy x=10 draws at x=110 relative to the shell. The wrapper is the slot's offset parent, but the helper never supplies its frame, and usePublishGeometry projects the slot at x=10. Setting a CSS translate for the same visual offset produces the correct rectangle.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: containing-block frame depends on finding a transform
- confidence: sure

## A withheld move can leave an old parent's exclusion marked undated
- where: src/react/focus/useGeometrySource.ts:278 (useGeometrySource.isCurrent)
- scenario: A throttled pane has no rectangle because its old renderer excluded it. Move it into a visible strip while publication is held. For a caller holding the public geometry source, isPlaced still returns false from the old published parent, while isCurrent(id, store.truth) returns undefined because it looks for the frame under the new parent. The available frame identifies the old parent and should yield false under the declared currency contract.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: function
- cause: exclusion lookup uses a different parent from the placement answer
- confidence: sure

## A hidden shell can mask a visible shell inside the same placement slot
- where: src/react/focus/usePublishGeometry.ts:136 (scrolledSlots)
- scenario: Custom pane chrome keeps two same-store shells for one pane in its placement box so a CSS breakpoint can switch views without remounting them. The first is hidden and the second is visible, with both using the normal data-node and data-node-container-root markers. findInDomScope returns the first shell using only the store check. The walk then skips the entire placement box's subtree, leaving the pane excluded even though its second shell is visible.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: shell discovery stops at the first same-store match
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 5 findings, files read: 5 -->

