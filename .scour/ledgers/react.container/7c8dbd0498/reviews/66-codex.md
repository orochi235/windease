## A completed resize loses its delayed report when another gesture starts
- where: src/react/AffordanceHandle.tsx:434 (AffordanceHandle.dispatch)
- scenario: A controlled strip pane queues an accepted size in its placement owner for a later task. Release the resize key, then press and release the pointer on the same seam without moving it before that task runs. The pointer press releases the pending report's handoffs, so storing the accepted size no longer emits seam.resized. A new key dispatch or turning off the affordance also drops the pending report.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: pending completion is discarded at gesture start
- confidence: sure

## Populating an open shadow root after mount can leave pane order stale
- where: src/react/ParentContext.tsx:337 (useChildRegistry.bind)
- scenario: Mount two Zone panes in the light DOM of a wrapper, then lazily attach an open shadow root to that existing wrapper and populate it with two named slots in reverse order. Neither attaching the root nor inserting its slots mutates the observed light DOM. The new root is absent from previousRoots, so its slotchange events never reach the registry. The store retains light DOM order until an unrelated observed change, even though the panes now draw in reverse slot order.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: shadow root discovery depends on an observed mutation or upgrade
- confidence: sure

## Resizing an outer store suppresses animations in an independent portaled store
- where: src/react/ParentContext.tsx:135 (DetachedScope)
- scenario: Place a second Provider inside a Zone pane and portal its independent container into a fixed-size overlay outside the Zone. While the outer Zone is being resized, reorder panes in the overlay. The detached subtree still inherits ResizeGestureContext, and useSettle forces the overlay's configured settle duration to zero even though its own layout has no resizing ancestor in the DOM.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: detached scope inherits the outer resize gesture context
- confidence: sure

## A grid seam reports a completed resize after returning to its original track sizes
- where: src/react/AffordanceHandle.tsx:454 (AffordanceHandle.dispatch)
- scenario: Start with grid columns set to 100px each, drag the first seam 8px left, then return to the starting point before releasing. The stored track values are back at their starting values, but strategyChanged remains true from the first write. The handler emits seam.resized even though none of the gesture's changes remain.
- evidence: read
- severity: low
- fix: src/drag-log.ts
- size: function
- cause: completion records any strategy write instead of the net change
- confidence: sure

## An unrelated height change is reported as acceptance of a delayed width resize
- where: src/react/AffordanceHandle.tsx:363 (AffordanceHandle.reportResize)
- scenario: A controlled pane keeps its old width when a horizontal seam proposes a new one, then changes only its height before the scheduled width update runs. The pending resize watcher sees the changed size key, and emitResize compares the full size object and reports the pane as resized by the seam. When the owner stores the proposed width, the watcher has already consumed that pane's answer.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: delayed answer matching ignores the axis owned by the gesture
- confidence: sure

## Canceling a resize loses the completion report when a controlled pane refuses restoration
- where: src/react/AffordanceHandle.tsx:680 (AffordanceHandle.finish)
- scenario: Resize a controlled strip pane whose owner stores the new width. Press Escape after the owner has accepted that width. If the owner's restoration callback throws before applying the original width, undoDrag throws after the handler has cleared unreported. The controlled pane keeps its resized width, but no seam.resized reports the change that stood.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: cancellation drops its report before restoration can fail
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
