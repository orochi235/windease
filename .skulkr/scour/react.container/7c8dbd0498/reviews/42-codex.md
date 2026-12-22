## Directly mounted Container exposes a subtree before its parent is shown
- where: src/react/Container.tsx:461 (StoreContainer)
- scenario: Register a container, show one of its children, and render a standalone Container for the parent before calling showNode on it. The mounted parent passes the active check, so the child's chrome appears and the parent registers as a drop target. A NodeRenderer for the same parent waits for its visible state before exposing the subtree.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: negative lifecycle check admits mounted parents
- confidence: sure

## A zero-depth pane can paint its nested controls above higher panes
- where: src/react/Container.tsx:810 (StoreContainer)
- scenario: In an overlapping placed layout with integer depths 0 and 1, give the bottom pane chrome with a positioned menu or nested resize handle at z-index 2. When placedPaint returns no depth map, the zero-depth wrapper has z-index auto, so its descendant paints above the depth-1 pane and can catch the pointer there. Depth zero needs a stacking context of its own so the pane's contents stay in its layer.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: line
- cause: zero depth treated as an absent z-index
- confidence: sure

## A replacement pane can measure its wrapped content at the removed pane's width
- where: src/react/Container.tsx:851 (StoreContainer)
- scenario: Replace a content-height child by unregistering it and registering and showing another child with the same ID in one transaction. If the new child needs an offscreen probe before the strategy can place it, the probe takes the width cached for the old child, potentially producing the wrong text height when the viewport is unchanged. The fallback width should come from the new pane's layout or the current viewport.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: function
- cause: measurement width cache keyed by reusable node ID
- confidence: sure

## Placement publication throttling makes a strip seam undercount bury overshoot
- where: src/react/AffordanceHandle.tsx:311 (AffordanceHandle.advanceBury)
- scenario: With Store throttle.notifyMs enabled, start 40px from a strip neighbor seam's clamp and make two 30px moves toward it in separate input tasks before the notify window closes. Truth reaches the clamp on the second move, with 20px of overshoot, but each move is compared with the same published 40px of remaining travel and counts zero. The earlier ruling assumes the render receives truth bounds. In this revision ContainerHost compute reads the parent and row from store.published, so even a synchronous React commit can still have stale bounds.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/container-host/strategy-calls.ts
- size: design
- cause: pointer overshoot measures travel against published bounds
- confidence: sure

## Releasing at the last move position re-enables settle before a throttled resize paints
- where: src/react/AffordanceHandle.tsx:458 (AffordanceHandle.release)
- scenario: Drag a strip seam with Store throttle.notifyMs and a nonzero settle duration. Release at the last pointermove position while that move's pane sizes are pending. The release move has zero delta and returns undefined, so onActiveChange clears the drag without requesting the final resize paint hold. When the pending sizes publish, the panes ease toward the last position instead of painting it with resize transitions suppressed.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/react/useSettle.ts
- size: function
- cause: final paint hold considers only writes made by pointerup
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
