## Flow geometry misses host attribute changes that move panes without resizing them
- where: src/react/focus/useFlowGeometry.ts:250 (useFlowGeometry)
- scenario: Inside an open shadow root under a flow container, a host toggles a data-density attribute on the wrapper of two slotted equal-size flex panes. CSS changes their order without resizing their boxes. The flow observer filters out that attribute, and the companion placement publisher does not discover descendant shadow roots when it has zero placed children, so the registry keeps the old positions until another refresh.
- evidence: read
- severity: medium
- size: line
- cause: mutation observer filters out arbitrary CSS selector attributes
- confidence: sure

## A CSS transition inside a flow container’s descendant shadow root leaves stale geometry
- where: src/react/focus/useFlowGeometry.ts:178 (useFlowGeometry)
- scenario: A wrapper inside an open shadow root under a flow container transitions its transform, carrying the panes assigned to its slot. The class mutation triggers an early measurement. The transition changes no ResizeObserver dimensions, and its completion event stays inside the shadow root. The flow hook listens there for scroll and slot changes, while the companion placement publisher does not discover descendant shadow roots with zero placements. The final position stays absent until another refresh.
- evidence: read
- severity: medium
- size: function
- cause: flow observation has no completion events for CSS motion
- confidence: sure

## A rotated sticky slot also freezes the non-sticky component of placement geometry
- where: src/react/focus/placement-scroll.ts:16 (placementScroll)
- scenario: A container has a 30-degree CSS rotation and a pane inside a top-sticky wrapper is settling toward a new horizontal strategy position. The one local sticky axis projects onto both screen axes, so both sticky flags are set. The publisher substitutes the live DOM position on both axes and loses the strategy's horizontal destination even though the sticky wrapper imposes no horizontal constraint in the container.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: design
- cause: screen-axis flags discard the direction of a transformed sticky constraint
- confidence: likely

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts

<!-- done: 3 findings, files read: 4 -->
