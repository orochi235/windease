## A CSS transform on the placement slot is missing from directional focus geometry
- where: src/react/focus/placement-scroll.ts:64 (placementScroll)
- scenario: Give a placed pane's outer slot a CSS translate or scale, for example a translated final state after a transition. The slot changes the pane's screen position or size. The scroll helper examines transforms only on its ancestors, and the publisher still projects the strategy rect through the shell or containing block alone. Directional navigation scores the pane at its former position or extent even after the transition-end refresh.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: the position projection omits the slot's own CSS transform
- confidence: sure

## Changing an existing sibling's class can leave the tab stop on a hidden pane
- where: src/react/focus/visibility-watch.ts:25 (watchedNodes)
- scenario: In the sibling-selector setup used by FocusProvider.test.tsx, render the sibling from the start and toggle its class instead of inserting it. Use visibility:hidden on the selected pane so no box resizes. The sibling is outside the observed subtree, and its parent's AROUND observation does not include descendant attributes. The selected pane retains tabIndex 0 when the visibly available pane should take it.
- evidence: read
- severity: medium
- size: function
- cause: observers see sibling insertion but miss sibling attribute changes
- confidence: sure

## A mounted zero-size flow copy cannot cancel another view's exclusion
- where: src/react/focus/useFlowGeometry.ts:143 (useFlowGeometry)
- scenario: In the two-flow-view setup covered by Container.root-origin.test.tsx, hide one copy of a pane and leave its counterpart visible but temporarily zero-width, such as an empty panel awaiting content. The latter supplies no bounds and is omitted from the drawn set. The hidden view can then publish an explicit exclusion and isPlaced returns false. A visible, unmeasured copy should cancel the exclusion and leave placement unknown, as it does when both copies are under one flow shell.
- evidence: read
- severity: low
- fix: src/react/focus/geometry-owner.ts
- size: design
- cause: renderer shares use the same set for visible panes and panes with measurable bounds
- confidence: sure

## An inset absolute containing block without a transform is ignored
- where: src/react/focus/placement-scroll.ts:79 (placementScroll)
- scenario: Add an inset to the position:relative containing block from the slotted absolute-pane fixture in FocusProvider.test.tsx, for example a 24px offset from the strategy shell. The slot's absolute position is relative to that block. The helper identifies the offset parent but supplies its frame only if it later encounters a CSS transform. The publisher projects from the shell and misses the block's 24px inset.
- evidence: read
- severity: medium
- size: function
- cause: using a new containing block's origin is conditional on finding a transform
- confidence: sure

## Moving a mounted renderer into an iframe leaves its geometry listeners in the old window
- where: src/react/focus/usePublishGeometry.ts:250 (usePublishGeometry)
- scenario: Mount a fixed-position layout into a portal host and move that same host into a same-origin iframe without unmounting the React tree. The ancestry refresh reads the new document's geometry once, but subsequent iframe window scrolls do not reach the move listener bound to the original window. The fixed shell's screen box and size stay constant while its page position changes, and the published page rect stays stale. Flow shells bind their window listeners the same way.
- evidence: read
- severity: low
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: the binding follows composed ancestors without rebinding on ownerDocument changes
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 5 findings, files read: 5 -->
