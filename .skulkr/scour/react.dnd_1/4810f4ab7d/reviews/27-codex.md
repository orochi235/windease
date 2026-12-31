## A shadow registration change can discard an observed modal opening
- where: src/react/dnd/DragProvider.tsx:372 (useOverlayMount)
- scenario: During a drag with a registered shadow-root drop target, the host opens a document dialog with showModal() and synchronously removes the shadow target registration before mutation delivery. The shadow removal disconnects the shared observer and discards the queued document open record. The dialog stays above the ghost because the popover path does not raise on shadow removal. The dialog is in the watched document throughout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: disconnect discards pending records for retained roots
- confidence: sure

## A scrollable transformed modal clips the fallback ghost at its edges
- where: src/react/dnd/DragProvider.tsx:293 (useOverlayMount)
- scenario: In the supported fallback without showPopover, drag a pane from a transformed modal with overflow auto, as in a scrollable editor dialog. Drag the cursor past the dialog edge onto its backdrop. The host is mounted inside the modal, which establishes its fixed containing block and clips its overflow. Inverting the transform aligns the coordinates but leaves the ghost clipped by the modal, so it disappears while the drag is active.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fallback portal inherits the modal's overflow clip
- confidence: sure

## The fallback can mount the ghost on the wrong side of a fullscreen shadow boundary
- where: src/react/dnd/DragProvider.tsx:252 (useOverlayMount)
- scenario: In the no-popover fallback, start a drag in an outer shadow root with a registered drop target in a nested shadow root. Request fullscreen on the target's enclosing element inside the nested root during the drag. Both roots report a fullscreenElement, with the outer root reporting the retargeted inner shadow host. Because the source's outer root is watched first, the fallback appends the ghost to that host's light DOM. A component with no slot never renders it. The ghost needs to mount under the actual fullscreen element inside the nested root.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first fullscreen match can be a retargeted shadow host
- confidence: sure

## A later touch that generates no click can let the drag's delayed click through
- where: src/react/dnd/pointerDrag.ts:121 (swallowNextClick)
- scenario: On a touch browser that reports delayed clicks as MouseEvents without pointerId, finish a drag and tap at its release position with a new touch before the drag click arrives. The second control handles touchend and calls preventDefault to avoid a compatibility click. Its pointerup still adds a laterReleases entry. The drag click is the only click delivered, but it matches that entry and propagates instead of being swallowed.
- evidence: read
- severity: low
- fix:
- size: design
- cause: assumes each qualifying pointerup produces a click
- confidence: likely

## Files read
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 4 findings, files read: 7 -->
