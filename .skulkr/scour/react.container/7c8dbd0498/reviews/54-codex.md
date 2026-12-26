## Memoized panes lose their declared order inside a portal
- where: src/react/ParentContext.tsx:159 (useChildRegistry.compareOrder)
- scenario: In the portaled flow Zone setup from src/react/sibling-order.test.tsx, wrap Panel in React.memo and use stable props. Reorder keyed portal siblings from A, B to B, A, or insert C before A. The outside DOM updates, but the existing panes skip their layout effects. The registry observes only the host and its composed descendants, and it sorts only the outside panes that reported. Store order therefore stays A, B on reorder, or becomes A, B, C on insertion, instead of matching the declared order.
- evidence: read
- severity: medium
- size: design
- cause: portaled ordering depends on pane effects rerunning
- confidence: sure

## A foreign key release splits one held resize key into several reports
- where: src/react/AffordanceHandle.tsx:859 (AffordanceHandle.onKeyUp)
- scenario: Hold ArrowRight on a strip separator, then press and release Shift while continuing to hold ArrowRight. Shift's keydown does no resizing, but its keyup emits seam.resized and clears the accumulated report. Subsequent ArrowRight repeats produce another report on ArrowRight release. The single held resize should report once when the resize key is released.
- evidence: read
- severity: low
- size: function
- cause: unfiltered keyboard release
- confidence: sure

## A nested Provider can drag a pane from the outer store
- where: src/react/Provider.tsx:17 (StoreScope)
- scenario: Mount a Provider for a second document inside the first document's DragProvider. Both documents have a movable pane with ID "editor". A DragHandle in the second document validates "editor" against the second store, but it inherits the first store's DragContext and passes that ID to the first controller. Dragging the inner editor onto an outer target can move the outer editor. The nested store boundary should prevent the inner handle from operating on the outer document.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragProvider.tsx, src/react/dnd/useDragHandle.ts
- size: design
- cause: drag controller inherited across a store boundary
- confidence: sure

## Resize reports attribute writes to a replacement pane that was never resized
- where: src/react/AffordanceHandle.tsx:120 (emitResize)
- scenario: Resize a strip pane by pointer, then reload that pane by unregistering and recreating it under the same ID and parent in one store transaction while the pointer is still down. The participant identity check ends the press, but the resulting seam.resized event lists the reused ID because the filter checks only current membership. The replacement pane should be excluded since none of the logged writes applied to it.
- evidence: read
- severity: low
- size: function
- cause: resize report discards logged pane identity
- confidence: sure

## A resize listener can detach a handle before its new pointer session is recorded
- where: src/react/AffordanceHandle.tsx:680 (AffordanceHandle.onPointerDown)
- scenario: Hold a resize arrow key so a keyboard resize report is pending, then press the same handle with the mouse. The pointer handler installs window listeners and emits the pending report before setting pointer.current. A seam.resized listener that synchronously switches off affordances with React flushSync causes cleanup to run while pointer.current is still null. The handler resumes and records a session on the detached handle, leaving its window listeners alive until a later pointer release or cancellation. Detaching during the report should tear down the session and stop press initialization.
- evidence: read
- severity: low
- size: function
- cause: pointer session published after a synchronous callback
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
