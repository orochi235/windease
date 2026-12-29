## An untransformed positioning wrapper shifts the actual slot without shifting its published rect
- where: src/react/focus/placement-scroll.ts:79 (placementScroll)
- scenario: A placed Zone renders a Panel inside a host wrapper styled `position: relative; left: 80px`. The absolute placement box is positioned against that wrapper, but with no transform the projection still uses the Zone's frame and misses the 80px inset. Directional navigation scores the pane at the wrong location.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: positioning frame selected only on a CSS transform
- confidence: sure

## Flow geometry misses the end of a transform animation on an outer ancestor
- where: src/react/focus/useFlowGeometry.ts:240 (useFlowGeometry)
- scenario: A flow-only preset sits inside an ordinary ancestor with a CSS translate animation that ends at a new position. The animation changes neither layout size nor attributes as it runs. The ancestor's completion event never reaches the flow shell listener, and the hook leaves its children at the old position in the geometry source until some unrelated refresh.
- evidence: read
- severity: low
- size: function
- cause: outer light-DOM ancestors are only watched for scroll and mutations
- confidence: sure

## A transformed placement frame can subtract a real scroll twice
- where: src/react/focus/usePublishGeometry.ts:524 (usePublishGeometry)
- scenario: A placed Zone has a consumer scroll wrapper between its shell and a translated positioned wrapper that contains the pane. The Zone's `scrollRef` points at the consumer wrapper. At a 40px scroll offset with unit scale, the transformed frame's live origin has already moved 40px, and the projected pane is moved another 40px by `layout.visible`. The pane publishes 40px above its drawn position.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: the projection only recognizes a scroller identical to the basis element
- confidence: sure

## Changing an existing sibling's class can leave the layout with no usable tab stop
- where: src/react/focus/visibility-watch.ts:9 (watchedNodes)
- scenario: Use the sibling selector from the existing visibility test, `.hide-first + * [data-node="a"]`, with `visibility: hidden` and a sibling flag that already exists before the focus root's ancestor. Toggle the flag's class imperatively while A is the tab stop. No watched node changes attributes and no box resizes, so A keeps its tab stop even though the browser can no longer tab into it. B stays at `tabIndex=-1`.
- evidence: read
- severity: medium
- size: function
- cause: ancestor child-list observation misses attributes of existing siblings
- confidence: sure

## A stale source rect masks the destination's current exclusion during a move
- where: src/react/focus/useGeometrySource.ts:274 (isCurrent)
- scenario: Mount the destination renderer before the source renderer, then move a pane into the destination where its chrome is CSS-hidden. In the destination's geometry commit, a registry subscriber can read `isPlaced(pane) === false` from the destination's new exclusion while the source's old rect is still in the registry. `isCurrent(pane, store.published)` returns false from that old rect, so showing logic can ignore the already-current destination exclusion and treat the pane as open.
- evidence: read
- severity: low
- size: function
- cause: currency is checked against the rect even when an exclusion supplies the placement answer
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts
<!-- done: 5 findings, files read: 5 -->
