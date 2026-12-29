## A nested store can register drag targets in the outer store's controller
- where: src/react/Provider.tsx:17 (StoreScope)
- scenario: Mount an independent Provider inside an outer DragProvider, and give both documents a zone with the same ID. The inner preset inherits the outer DragContext and registers its element using that ID. A drag in the outer document can now hit the inner document's geometry and resolve the target in the outer store. The inner tree should use only a controller for its own store.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/dnd/DragProvider.tsx
- size: design
- cause: store isolation omits the drag controller
- confidence: sure

## A resize listener can detach the handle before its pointer session is recorded
- where: src/react/AffordanceHandle.tsx:688 (AffordanceHandle.onPointerDown)
- scenario: Resize a focused seam with an arrow, then press the seam with the mouse while the key is still held. The pointerdown reports the pending keyboard resize. If a seam.resized listener synchronously unmounts the handle with flushSync, cleanup sees no pointer, so the pointerdown resumes on the detached handle, records a live session and marks resizing active. The detached handle should leave neither a session nor an active resize behind.
- evidence: read
- severity: medium
- size: function
- cause: host callback before session ownership is recorded
- confidence: sure

## Confirming a keyboard bury can restore over a synchronous listener's resize
- where: src/react/AffordanceHandle.tsx:805 (AffordanceHandle.onKeyDown)
- scenario: Arm a hide with the arrow still held so a resize report is pending, then press Enter. A seam.resized listener can change another captured pane's size while leaving the victim at the endpoint, for example on a strip with independent pane resizing. The confirmation checks the victim and endpoint but skips checking the captured sizes again after reporting. The hide can then restore the older size over the listener's change.
- evidence: read
- severity: medium
- size: function
- cause: resize capture validated before notifying listeners
- confidence: likely

## Reordering memoized portal children leaves the store in the old order
- where: src/react/ParentContext.tsx:156 (useChildRegistry.compareOrder)
- scenario: Adapt the documented preset sibling-order pattern in src/react/sibling-order.test.tsx by putting each Panel in a memoized component inside the keyed section rendered into the outside portal. Swap the keyed sections without changing their pane props. React moves the sections in the portal, but the memoized panes skip their report effects. The registry only observes the host and shadow roots inside it, so even a host snapshot leaves these panes in their former slots instead of reflecting the declared swap.
- evidence: read
- severity: medium
- size: design
- cause: portal order depends on rerunning child effects
- confidence: sure

## Releasing an unrelated key splits a keyboard resize report
- where: src/react/AffordanceHandle.tsx:859 (AffordanceHandle.onKeyUp)
- scenario: Hold ArrowRight on a seam to resize it, then press and release Shift while ArrowRight remains down. Shift's keyup publishes seam.resized, and subsequent ArrowRight repeats and its release produce another report for the same held arrow. The report should wait for release of the resize key or loss of focus.
- evidence: read
- severity: low
- size: function
- cause: every keyup flushes the resize report
- confidence: sure

## Keyboard hide validation overlooks panes held to their rendered size
- where: src/react/AffordanceHandle.tsx:440 (AffordanceHandle.revalidateKeyboardPress)
- scenario: In the overflow strip configuration exercised by src/react/seam-resized.test.tsx, shrinking b also writes a's rendered width as a hold while b is the only resized pane. With overshoot set to hide, step b to its floor and arm the hide. If the host changes a's width after the keyboard step, a can be outside affects and appears only in held. Revalidation misses the external change, and confirming the hide can restore a's pre-gesture width over it while b remains at its floor.
- evidence: read
- severity: medium
- size: line
- cause: held IDs omitted from size revalidation
- confidence: likely

## A clamped keyboard move can announce a later pointer or programmatic move
- where: src/react/AffordanceHandle.tsx:791 (AffordanceHandle.onKeyDown)
- scenario: Focus a desktop window's keyboard move handle and press an arrow toward an edge where the window is already clamped. The dispatch guard accepts the handle even though the strategy leaves its rect unchanged, and the component stores its old position as a pending keyboard move. With focus still there, move the window by changing its placement through the store or by dragging the same handle. The live region announces that later movement as fulfillment of the clamped key. Only a position change caused by the accepted keyboard move should trigger the announcement.
- evidence: read
- severity: low
- size: function
- cause: handle acceptance treated as a pending position change
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 7 findings, files read: 6 -->
