## A canceled popover opening leaves the drag ghost hidden for the whole drag
- where: src/react/dnd/overlayMount.ts:188 (useOverlayMount)
- scenario: An application cancels opening of unexpected popovers in a document capture listener for `beforetoggle`. When the provider opens the ghost's manual popover, the browser honors the cancellation without throwing. The host remains hidden with its `popover` attribute and the drag never switches to the fallback host.
- evidence: read
- severity: low
- size: function
- cause: treats a nonthrowing showPopover call as proof of visibility
- confidence: sure

## The fallback can put the ghost behind a dialog opened on fullscreen entry
- where: src/react/dnd/overlayMount.ts:208 (onFullscreen)
- scenario: In a browser using the fallback, a drag is active when a viewer calls `requestFullscreen()` and opens a modal over the viewer in the fulfillment callback. The dialog's open-attribute mutation can be delivered before the queued fullscreenchange event, even though the dialog entered the top layer last. The handlers record the modal first and fullscreen second. The fallback prefers that reversed observation order over the modal under the cursor and mounts the ghost under the modal and backdrop.
- evidence: read
- severity: low
- size: function
- cause: top-layer order inferred from delivery of two differently scheduled notifications
- confidence: likely

## A revealed provider refuses drags started from its children's layout effects
- where: src/react/dnd/DragProvider.tsx:107 (DragProvider)
- scenario: A child starts an imperative drag in a layout effect on mount. It succeeds on first mount. If the surrounding Suspense boundary hides and then reveals the same provider, the provider's cleanup has retired its controller. The child's replayed layout effect runs before the parent's revive effect, so the same `tryBegin` call is refused and the drag never starts. Strict Mode's effect replay has the same ordering.
- evidence: read
- severity: low
- size: design
- cause: controller revival runs after descendant layout effects
- confidence: sure

## The fallback ghost disappears when a fullscreen custom element has no slot
- where: src/react/dnd/overlayMount.ts:181 (fallback)
- scenario: In the popover-free fallback, a fullscreen custom element renders the drag source and a registered drop target in its shadow root and exposes no slot. The fullscreen element is correctly identified, but appending the portal host to that element puts it in unslotted light DOM. Its ghost has no rendered box even though the fullscreen component and the drag are visible.
- evidence: read
- severity: low
- size: function
- cause: fullscreen mount assumes the element renders its light-DOM children
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts
<!-- done: 4 findings, files read: 9 -->
