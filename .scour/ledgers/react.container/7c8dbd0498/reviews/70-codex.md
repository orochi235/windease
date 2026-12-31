## A second resize step drops a completed gesture's delayed placement report
- where: src/react/AffordanceHandle.tsx:434 (AffordanceHandle.dispatch)
- scenario: A strip has a controlled pane at its minimum width next to a fill pane. Press and release the arrow that grows the controlled pane, whose onPlacementChange queues a delayed write. Press Home before the owner writes that answer. The seam is still at its minimum, so Home writes nothing, but dispatch releases the previous report before checking whether Home writes. When the delayed answer reaches the store, no seam.resized event reports it as documented.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: pending reports cleared before a replacement write
- confidence: sure

## A shadow root attached after binding leaves child order and visibility stale
- where: src/react/ParentContext.tsx:335 (useChildRegistry.bind)
- scenario: Render two Panels as light children of an already-defined custom element inside a Zone. After mount, the element lazily attaches an open shadow root and fills it with named slots in reverse order, or omits one pane's slot. No light DOM changes. The registry observes the Zone's light subtree and the shadow roots that existed when it bound, while the definition watcher skips elements already defined. The new root's slotchange events do not cross its boundary. The Zone keeps the old order and still considers an unslotted pane drawn until an unrelated refresh reaches the registry.
- evidence: read
- severity: low
- fix: src/react/custom-element-upgrades.ts
- size: design
- cause: no invalidation for late shadow attachment
- confidence: sure

## A nested store inherits the outer store's resize animation suppression
- where: src/react/ParentContext.tsx:135 (DetachedScope)
- scenario: Put an independent Provider and Zone inside a pane of a resizable outer Zone. Give the inner Zone a nonzero settle duration and reorder its own panes while an outer seam is held. DetachedScope resets the outer layout context but leaves the resize gesture context in scope. The inner Zone's useSettle reads it and disables the inner store's reorder animation, even when resizing a different outer pane that leaves the inner Zone's viewport fixed.
- evidence: read
- severity: low
- size: line
- cause: inherited resize context crosses store boundary
- confidence: sure

## A resize can install a placement listener after its handle has unmounted
- where: src/react/AffordanceHandle.tsx:459 (AffordanceHandle.dispatch)
- scenario: A controlled Panel's onPlacementChange synchronously turns off the Zone's affordances with flushSync and declines the proposed size. The handle's cleanup calls reportResize while dispatch is landing, so it only marks the report due. Cleanup then releases the pending slot, which is still empty. After the callback returns, dispatch records the offer and services the deferred report, which installs a watcher after cleanup. The Panel and its placement control are still mounted. With no size answer, the store listener retains the detached handle's report indefinitely, and a later placement change can be reported by that detached handle.
- evidence: read
- severity: medium
- size: function
- cause: deferred reporting runs after listener cleanup
- confidence: sure

## A height update can be reported as acceptance of a pending width resize
- where: src/react/AffordanceHandle.tsx:368 (AffordanceHandle.reportResize)
- scenario: Resize a controlled Panel's width in a horizontal strip. The owner leaves the proposed width pending. After keyup, the app independently updates only the pane's height while keeping the same width. The watcher treats the top-level size key changing as an answer, and emitResize compares the entire size object with its baseline. It reports the pane as resized by the seam even though the requested width never landed, and stops watching for the eventual width answer.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: answer matching ignores the resized axis
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx
<!-- done: 5 findings, files read: 6 -->
