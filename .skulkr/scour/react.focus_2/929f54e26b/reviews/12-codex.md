## A flow pane dropped from a shadow slot loses its rect but is never marked unplaced
- where: src/react/focus/useFlowGeometry.ts:47 (flowPaneElements)
- scenario: A flow container renders a visible, registered pane into an open shadow host's named slot. Rename the slot while leaving the light DOM pane and store membership intact. The composed-only walk now skips the pane, so measurement removes its old rect but never adds it to the CSS-hidden set. The geometry source answers unknown placement for a pane the DOM explicitly hides. The placed renderer handles this same case by checking undistributed light children for exclusions.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: undistributed children omitted from visibility scan
- confidence: sure

## Dropping a flow renderer can silently withdraw its geometry exclusions
- where: src/react/focus/useFlowGeometry.ts:302 (useFlowGeometry)
- scenario: A mounted flow renderer reports a CSS-hidden child as unplaced and has no measured rects. Unmount that flow renderer while keeping its shared owning shell mounted. Cleanup removes the share and updates the registry's exclusions, but clear(true) only commits and refreshes after deleting a rect. Subscribers miss the transition out of unplaced, and another view can wait for an unrelated refresh before reclaiming ownership.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: cleanup ignores exclusion and rank changes
- confidence: sure

## Rotating a sticky slot rotates its published correction even though the sticky inset still acts in the parent axes
- where: src/react/focus/placement-scroll.ts:25 (placementScroll)
- scenario: A host places a slot under a vertical scroller and styles the slot with position: sticky, top: 0, and transform: rotate(90deg). When scrolling pins the slot, top changes its pre-transform position along the scroller's vertical axis. The code derives that axis from the slot's own transformed frame, which points horizontally, so usePublishGeometry corrects the horizontal coordinate and leaves the vertical coordinate following the scroll.
- evidence: read
- severity: medium
- fix: src/react/focus/placement-scroll.ts
- size: function
- cause: sticky correction uses the moved element's transform
- confidence: sure

## Placed geometry misses a hidden pane shell inside an open shadow root
- where: src/react/focus/usePublishGeometry.ts:145 (scrolledSlots)
- scenario: A placed container's visible placement wrapper holds a custom element, and its chrome renders the same pane's container shell inside the custom element's open shadow root. Set display: none on that shell while keeping the placement wrapper visible. The lookup for the pane shell stops at the shadow boundary, so the publisher checks the visible wrapper and continues to report the pane as placed. The same shell in light DOM excludes the pane.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: light-DOM lookup inside a composed-tree walk
- confidence: sure

## Geometry subscribers miss a newly current frame when its boxes and exclusions stay the same
- where: src/react/focus/useGeometrySource.ts:100 (createRegistry)
- scenario: Subscribe to geometry for a placed strip, then change a container config option that preserves the layout, such as raise. The old frame fails describesChild against the new store view. Once the strip has rendered, isCurrent answers true again, but publication only compares rects and exclusions, so the geometry subscriber receives no signal to read the newly current frame.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: frame currency omitted from change detection
- confidence: sure

## A nested slotted pane can drop visibility observation for its enclosing pane's descendants
- where: src/react/focus/visibility-watch.ts:73 (watchVisibility)
- scenario: A focus root inside an open shadow tree contains a slot projecting an outer pane from light DOM. Mount a nested pane inside that outer pane later. The outer pane is registered first and observed with subtree enabled, but the nested pane's parent walk observes the outer pane again with attributes only. The browser replaces the first registration. Neither the focus root nor the shadow root observes the projected light subtree, so changing a class on an intermediate wrapper that hides or reveals focusable chrome can leave the roving tab stop stale.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: ancestor observation overwrites subtree options
- confidence: sure

## Files read

src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts
src/react/focus/visibility-watch.ts

<!-- done: 6 findings, files read: 5 -->
