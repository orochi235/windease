## Flow geometry excludes a pane whose inner focus wrapper overrides inherited visibility
- where: src/react/focus/useFlowGeometry.ts:134 (useFlowGeometry)
- scenario: A flow pane has a host wrapper marked with its node ID and `visibility: hidden`, with the preset's actual focus wrapper for the same ID inside it styled `visibility: visible`. The outer marker stops the pane walk, and the descendant check ignores markers for that same ID. The flow publisher therefore marks the pane unplaced even though its focus wrapper is visible.
- evidence: read
- severity: medium
- fix: src/react/focus/pane-tree.ts
- size: function
- cause: outer marker masks visible same-ID wrapper
- confidence: sure

## Visibility tracking misses class changes on siblings outside the focus root
- where: src/react/focus/visibility-watch.ts:24 (watchedNodes)
- scenario: A toolbar immediately preceding a fixed-size focus root toggles an `expanded` class, and a selector such as `.toolbar.expanded + .workspace [data-node]` switches a pane to `visibility: hidden`. The mutation happens on an existing sibling outside the root subtree, so observing the common parent for its own attributes and child-list changes never reports it. With no resize or CSS effect event, the roving tab stop can stay on the hidden pane until another refresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sibling attributes lie outside the observer coverage
- confidence: sure

## A positioned wrapper's inset reaches the pane only when the wrapper is transformed
- where: src/react/focus/placement-scroll.ts:77 (placementScroll)
- scenario: A placed slot is absolute inside a relative wrapper inset 30px from the layout shell. Its CSS coordinates are relative to the wrapper, and `offsetParent` identifies that wrapper. With ordinary positioning the publisher still uses the shell as the origin, so the pane is reported 30px away from its actual position. Adding a visually neutral transform to the wrapper makes the geometry snap to the correct position without moving the pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measured containing block is used only after a transform is found
- confidence: sure

## Placed geometry can use a hidden chrome copy when a visible copy occupies the same slot
- where: src/react/focus/usePublishGeometry.ts:138 (scrolledSlots)
- scenario: A placement box contains two same-ID container renderers for responsive chrome, with the first hidden by CSS and the second visible. The search accepts the first renderer from the store without checking visibility, then tests only that renderer's subtree. The parent marks the pane unplaced and drops its rect even though the second copy is shown in the same slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first matching nested renderer selected before visibility is checked
- confidence: sure

## Flow geometry misses changes inside a boxless pane's shadow root
- where: src/react/focus/useFlowGeometry.ts:134 (useFlowGeometry)
- scenario: A boxless flow group hosts its only visibly drawn child inside an open shadow root. A host script toggles the child's `visibility` in that root. The group's box and the flow shell's size stay fixed. The pane walk stops at the marked group, and the descendant visibility check reads the shadow tree without registering it for observation. The flow publisher keeps its previous drawn or unplaced answer until another refresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shadow boundaries collected for the outer walk only
- confidence: sure

## A former parent's rect still answers that the destination placed a moved pane
- where: src/react/focus/useGeometrySource.ts:264 (useGeometrySource)
- scenario: A published pane moves from a rendered container to a destination whose renderer has yet to publish. During the store event, before React's geometry effects, `isPlaced(pane)` reports true on the strength of the former parent's rect. The new parent has no placement result, so its answer should be unknown. The same source already recognizes the old frame when asked whether its rect is current.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rect presence used without checking the frame's parent
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 6 findings, files read: 5 -->
