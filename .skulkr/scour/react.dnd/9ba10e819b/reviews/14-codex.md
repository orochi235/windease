## Imperative drags in an iframe render their ghost in the parent document
- where: src/react/dnd/DragProvider.tsx:150 (DragOverlayPortal)
- scenario: Use the public controller to start a drag with `tryBegin(id, { targetWindow: iframe.contentWindow, cursor })` and iframe-local coordinates. Hit-testing uses the iframe window, but only `trackPress` populates `documentForDrag`, so the ghost and grabbing cursor go into the outer document instead of the iframe.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/react/dnd/pointerDrag.ts
- size: design
- cause: overlay document derived from only one drag entry point
- confidence: sure

## Changing a target's callback options can invert the priority of layered registrations
- where: src/react/dnd/useDropTarget.ts:35 (useDropRegistration)
- scenario: A container has a built-in intent target and a later custom `useDropTarget` layer supplying an insertion index for the same id. Toggle the built-in drop configuration so its registration changes, for example enable split on drop. Removing and appending that layer puts it above the custom layer, so the built-in intent silently takes over the insertion decision while the custom hook stays mounted.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/DragController.ts, src/dnd/DragEngine/targets.ts
- size: design
- cause: registration replacement changes layer order
- confidence: sure

## Padding in a non-wrapping flex drop target turns an in-row drop into a prepend or append
- where: src/react/dnd/useDropIntentTarget.ts:191 (flowDropIntent)
- scenario: A horizontal flex Zone has one row of cards and vertical padding. Drop in the bottom padding with the cursor horizontally between the first two cards. The cursor remains inside the target but lies below the only track's measured children, so the fallback appends after the last card. The horizontal midpoint should still select the seam within that single row.
- evidence: read
- severity: medium
- size: function
- cause: track envelopes used to reject the only row on the cross axis
- confidence: sure

## Displaced drop hit-testing introduces children that have no rendered chrome
- where: src/react/dnd/useDropIntentTarget.ts:331 (useDropIntentTarget)
- scenario: A store-backed Container renders a chrome map that omits one kind, while its strategy still places every member. The first hover measures only actual chrome. Once an accepted insert preview displaces the DOM, hit-testing uses base placements for all visible store members, including the omitted kind. Releasing over that empty slot can now select the omitted child for a split or stack even though the same point had no such target before the preview.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: base geometry uses all store members instead of the rendered subset
- confidence: sure

## A drop target follows ref changes only when the hook owner renders
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: A component passes a stable ref to both `useDropTarget` and a child that attaches it to its own target element. The child independently replaces its div with a section or hides it. The owner's effect does not run when only the child commits, so the connected replacement receives no drops and the controller retains the detached element and its registration.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: ref attachment is polled on owner commits
- confidence: sure

## A canceled press can take ownership of a replacement drag on the same node
- where: src/react/dnd/pointerDrag.ts:183 (trackPress)
- scenario: A controller subscriber cancels a pointer-started drag at begin and immediately starts a new imperative drag for the same node, for example to transfer to a keyboard interaction. The original begin call still succeeds, and its check only compares the node id. The released pointer then drops the new drag, and until then the overlay can read the original pointer's document.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: node identity used as gesture identity across synchronous callbacks
- confidence: sure

## Locked reorder sources still suppress native drags
- where: src/react/dnd/useReorderSources.ts:234 (useReorderSources)
- scenario: A pane in a `reorder: true` container contains an image or link that was natively draggable. Lock the pane's move axis or the parent's dragOut axis. Pointerdown declines to start windease DnD, but the wrapper still prevents the native dragstart, leaving neither drag available. The explicit DragHandle path drops its native drag suppression when locked.
- evidence: read
- severity: low
- size: function
- cause: native drag guard omits the reorder permission check
- confidence: sure

## An incoming tab can occupy the stack body while another tab is reported active
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Preview an incoming pane at seam zero in a stack containing tab A and no explicit activeId. The stack places the incoming pane as its fallback body, but the hook searches placements only among current store children and falls back to A. Consumer tab chrome therefore marks A as active while the preview layout shows the incoming tab's slot.
- evidence: read
- severity: medium
- size: function
- cause: preview active selection is restricted to committed membership
- confidence: sure

## A view change can leave the preview cursor in the previous layout coordinate space
- where: src/react/dnd/useDropPreview.ts:84 (useDropPreview)
- scenario: While hovering over a custom strategy that positions its insert preview at the supplied cursor, change the target Container's view scale from 1 to 2 with the mouse held still. The render that applies the new transform reads the previous committed transform from the DOM when producing the preview input. A transform-only commit does not itself produce a pointer sample or resize the layout box, so the preview can continue using coordinates for the old zoom until another sample arrives.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/useContainerLayout.ts
- size: design
- cause: preview input samples the DOM before its transform commits
- confidence: likely

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 9 findings, files read: 12 -->
