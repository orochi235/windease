## An escaped sticky wrapper makes fixed-pane geometry follow the settling box
- where: src/react/focus/placement-scroll.ts:66 (placementScroll)
- scenario: Put a fixed-position placement box inside a top-sticky wrapper inside a transformed shell. The shell establishes the fixed box's containing block, so the sticky wrapper's movement does not affect the box. The ancestor walk still records the wrapper's sticky axis despite `holds` being false. During a layout settle transition the publisher substitutes the live position for the destination on that axis.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Sticky detection ignores the containing-block test used for scrolling.
- confidence: sure

## A transformed placement wrapper inside the layout scroller counts its scroll twice
- where: src/react/focus/usePublishGeometry.ts:519 (usePublishGeometry)
- scenario: Put a transformed positioning wrapper for a placed pane inside a descendant passed as the container's layout scroller. At scale 1, scrolling that element by 30px already moves the wrapper's measured frame by 30px. The basis projection also subtracts the 30px in `visible.y`, so the focus rect moves by 60px while the pane moves by 30px.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: The transformed basis only distinguishes whether it is the scroller, omitting whether it is inside the scroller.
- confidence: sure

## A positioned placement wrapper loses its inset when it has no CSS transform
- where: src/react/focus/placement-scroll.ts:79 (placementScroll)
- scenario: Draw an absolute placement at left 10px under an intermediate `position: relative; left: 100px` wrapper in custom container chrome. The wrapper is the offset parent, but the projection uses the shell's origin and publishes left 10px from the shell instead of 110px. Adding an identity transform such as `translateX(0)` to the wrapper activates the candidate frame and produces the correct rectangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: A discovered positioning frame is used only if an intervening element has a transform.
- confidence: sure

## Moving a mounted container into another document leaves its observers bound to the old window
- where: src/react/focus/usePublishGeometry.ts:253 (usePublishGeometry)
- scenario: Move a mounted container's host element into a same-origin iframe using DOM reparenting while keeping the React tree and element identity. The ancestry watcher can schedule a measurement for the move, but subsequent resize or page scroll in the iframe misses the original window's listeners. The flow observer also stays on its original window. Geometry can remain at its earlier position until a separate refresh.
- evidence: read
- severity: low
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: Observer bindings capture the window once while the element binding is keyed on element identity.
- confidence: sure

## A sibling's class toggle can leave the focus scope without a tab stop
- where: src/react/focus/visibility-watch.ts:23 (watchedNodes)
- scenario: Place a host toggle immediately before the focus scope and use `.closed + .windease-focus-root [data-node="a"] { visibility: hidden }`. Toggle the class imperatively while pane A owns the tab stop and pane B is still visible. The parent observation sees child insertion and removal, but the sibling's class mutation and the visibility change cause no observer callback. A retains tabindex 0 and B retains tabindex -1 until an unrelated refresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Ancestor observation does not include attributes of siblings used by selectors.
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 5 findings, files read: 5 -->
