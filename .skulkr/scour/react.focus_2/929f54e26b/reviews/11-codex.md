## Two views that draw different children lose one view's focus geometry
- where: src/react/focus/usePublishGeometry.ts:425 (usePublishGeometry)
- scenario: Mount two views of a root, each drawing a different pane through its chrome filter. Both views rank 2. Only the winning view can publish rects, and its filtered children are published as unplaced even when the other mounted view draws them. Keyboard navigation drops those panes despite the documented rule that a container drawn by two hosts shows whatever either draws.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts, src/react/focus/geometry-owner.ts
- size: design
- cause: Exclusive per-container ownership of child reports
- confidence: sure

## Flow geometry forgets panes when a shadow slot stops projecting them
- where: src/react/focus/useFlowGeometry.ts:51 (flowPaneElements)
- scenario: Give a flow pane a slot name that matches an open shadow host's slot, then change the name to one the host does not provide. A remeasurement drops the old rect but never adds the pane to exclusions because traversal skips the now-unassigned light child. The source answers unknown instead of unplaced for a pane still registered and visible in the store. Placed geometry explicitly checks unassigned children for this case.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: Traversal omits undistributed children from visibility accounting
- confidence: sure

## A stylesheet rule driven by a sibling outside the focus root can strand the layout's Tab stop
- where: src/react/focus/visibility-watch.ts:61 (watchVisibility)
- scenario: Put a toolbar immediately before the focus root and use a rule such as `.toolbar[data-mode="compact"] + .windease-focus-root [data-node="inspector"] { visibility: hidden }`. Change the toolbar attribute while Inspector is the layout's sole Tab entry. The observer watches the root and its ancestors, and the stylesheet, dimensions and pane attributes do not change. The hidden pane keeps the only tabIndex 0 until another refresh.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: Visibility observation misses external selector dependencies
- confidence: sure

## Sticky geometry under a skew picks up movement on the non-sticky axis
- where: src/react/focus/usePublishGeometry.ts:522 (usePublishGeometry)
- scenario: Put a top-sticky wrapper in a shell with `transform: skewX(45deg)` and move its pane horizontally by 40 layout pixels with a settle transition. The live slot still trails the destination by 40 screen pixels on x. The sticky correction projects that horizontal difference onto the normalized screen direction (1, 1), inventing 20 pixels of vertical motion. Its published vertical position should reflect only the actual sticky displacement.
- evidence: read
- severity: low
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: Orthogonal projection onto a skewed layout axis
- confidence: sure

## A placed pane's hidden shell is missed when it is rendered inside an open shadow root
- where: src/react/focus/usePublishGeometry.ts:145 (scrolledSlots)
- scenario: Project a preset's shell through an open shadow host inside its placement box. Hide the shell with a visibility rule in that shadow tree. The box remains visible and querySelector cannot reach the shell, so the geometry source still reports a placed rect. The equivalent light-DOM shell is checked and its rect withdrawn.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: Light-DOM lookup for a composed descendant
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 5 findings, files read: 5 -->
