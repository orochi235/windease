## Hold grips lose their long-press CSS inside shadow roots
- where: src/react/dnd/DragHandle.tsx:43 (DragHandle)
- scenario: Mount the documented `<DragHandle touchScroll="hold">` inside a shadow root with the package stylesheet loaded in the document. The handle does not install shadow-local styles in hold mode, so the document's hold selectors cannot disable text selection or the WebKit touch callout inside the root. A long press on the title can invoke browser selection or its callout while the library is waiting to arm the drag.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts, src/react/styles.css
- size: function
- cause: shadow-local grip styles are installed only for immediate touch claims
- confidence: likely

## The drag cursor skips registered closed shadow roots
- where: src/react/dnd/DragProvider.tsx:160 (DragOverlayPortal)
- scenario: Start a mouse drag over a grip or registered drop surface in a closed shadow root whose pane sets `cursor: grab`. The controller already supplies the actual ShadowRoot, but the overlay skips installing its cursor stylesheet there. The pane's cursor can remain `grab` while the ghost reports a rejected drop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: filtering out closed roots the controller can access
- confidence: sure

## A fallback overlay can disappear when its modal is removed
- where: src/react/dnd/DragProvider.tsx:280 (useOverlayMount)
- scenario: In a browser without popover support, start dragging from a modal and have React conditionally unmount that dialog while keeping the drag provider and source node alive. The fallback host is a child of the dialog. Removing the dialog from the DOM does not mutate its `open` attribute, and the observer watches only that attribute, so the active ghost remains portaled into the detached dialog instead of returning to the body.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback host reparenting misses dialog removal
- confidence: sure

## A closed shadow slot cannot start a drag from its assigned content
- where: src/react/dnd/pointerDrag.ts:57 (insideGrip), src/react/dnd/useDragHandle.ts:54 (ownsPress)
- scenario: Put a `<DragHandle>` around a named slot in a closed shadow root and assign a light-DOM button to that slot. The pointerdown reaches the grip through the slot, but the assigned button exposes a null `assignedSlot` for a closed root. Walking from the button follows its light-DOM parent and never reaches the grip, so pressing the visible button cannot start the drag.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: reconstructed ancestry loses closed slot assignments
- confidence: sure

## Closing the top modal can send the fallback ghost behind another open modal
- where: src/react/dnd/DragProvider.tsx:213 (useOverlayMount)
- scenario: In a browser without popovers, start a drag inside modal A, then open B and C above it. The fallback moves the ghost into C. When C closes, the observer passes no open dialog, so the fallback finds A through the source grip and mounts the ghost in A, behind the still-open B.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source ancestry takes precedence over the current modal stacking order
- confidence: sure

## Active pointer drags have no pagehide cleanup
- where: src/react/dnd/pointerDrag.ts:434 (trackPress)
- scenario: Navigate away during a drag, then return to the page from the back-forward cache after releasing the pointer elsewhere. If the original window receives pagehide without receiving a blur or a release event, its React tree and controller can resume with the old drag still active. The pagehide listener exists only after cancellation, so it cannot end this session or remove its live input guards.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pagehide is handled only by the canceled-release watcher
- confidence: likely

## The fallback ghost uses the wrong coordinate origin inside a transformed modal
- where: src/react/dnd/DragProvider.tsx:229 (useOverlayMount)
- scenario: On a browser without popovers, drag from inside a modal centered with `transform: translate(...)`. The fallback appends the fixed overlay host inside that modal, where fixed descendants are positioned relative to the transformed containing block. The renderer still gets viewport coordinates, so the default chip is offset from the pointer.
- evidence: read
- severity: low
- fix: src/react/dnd/defaultDragOverlay.tsx
- size: design
- cause: viewport coordinates rendered in a modal-local fixed containing block
- confidence: sure

## A modal in an unrelated shadow root can cover the manual drag popover
- where: src/react/dnd/DragProvider.tsx:280 (useOverlayMount)
- scenario: Start a drag in the main document, then show a modal inside an open shadow root that contains neither the source nor a registered drop layer. The document's mutation observer does not observe inside that root, the controller never reports it to the overlay, and the toggle handler only recognizes elements with `popover`. The newer top-layer dialog can cover the ghost without triggering a raise.
- evidence: read
- severity: low
- fix:
- size: design
- cause: modal observation is scoped to the drag's registered roots
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 8 findings, files read: 7 -->
