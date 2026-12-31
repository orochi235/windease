## An explicit grip inside a draggable ancestor lets the browser take over
- where: src/react/dnd/pointerDrag.ts:151 (suppressNativeDrag)
- scenario: Put a `useDragHandle` grip inside a linked card, with the link wrapping the grip. The press belongs to the grip, but the native drag starts on the link. The dragstart path starts at the link, so the grip containment check passes the event through and the browser can interrupt the pointer gesture. The guard should also cover the native draggable ancestor of the initiating press.
- evidence: read
- severity: medium
- size: function
- cause: native drag source assumed to be within the grip
- confidence: sure

## A boxless drag handle lets touch scrolling cancel the drag
- where: src/react/dnd/DragHandle.tsx:59 (DragHandle)
- scenario: Use `style={{ display: 'contents' }}` on a handle so its title and buttons remain grid or flex items of the surrounding layout. Mouse dragging works, but the handle has no box on which its inline `touch-action: none` can act. The browser takes a finger swipe as a page scroll and cancels the press. The touch claim needs to reach a box that participates in hit-testing.
- evidence: read
- severity: medium
- size: design
- cause: touch action is assigned only to the wrapper
- confidence: sure

## Container-query changes can leave an inline grip unable to claim touches
- where: src/react/dnd/DragHandle.tsx:49 (DragHandle)
- scenario: Style a handle as a block in a wide pane and as inline under a CSS container query in a narrow pane. Resize the pane with a windease seam while the window stays the same size. When the query container's size changes through layout without a class or style attribute mutation on the handle or its ancestors, the marker is never refreshed. The now-inline handle cannot claim touch gestures with its inline touch action.
- evidence: read
- severity: low
- size: function
- cause: grip display is refreshed on attribute mutations and window resize only
- confidence: sure

## The drag cursor does not override explicit cursors inside shadow roots
- where: src/react/dnd/DragProvider.tsx:156 (DragOverlayPortal)
- scenario: Drag with the default overlay over a drop target rendered in an open shadow root, with an internal button styled `cursor: pointer`. The document-wide rule never matches the button, whose own cursor wins over inheritance from the host, so the cursor still suggests a click even during a rejected hover.
- evidence: read
- severity: low
- size: design
- cause: the cursor override is scoped to the document stylesheet
- confidence: sure

## Escape can leave release listeners behind when the pointer crosses an iframe
- where: src/react/dnd/pointerDrag.ts:266 (stop)
- scenario: Start a mouse drag in the parent page, press Escape while still holding the button, then move over an embedded iframe and release. Cancel relinquishes the capture that would have kept release events in the parent. Moving across the frame does not itself blur the parent window, and release in the iframe does not bubble to it. The old press and its release listeners stay attached to the parent window even if its drag UI unmounts, until the window blurs or the same pointer next presses there.
- evidence: read
- severity: low
- size: function
- cause: canceled-release listeners have no expiry and outlive pointer capture
- confidence: sure

## Stylesheet-defined inline handles stay inline inside a shadow root
- where: src/react/dnd/DragHandle.tsx:46 (DragHandle)
- scenario: Render the drag UI in an open shadow root with local CSS setting the handle's class to `display: inline`, while the normal windease stylesheet is loaded in the document. The handle correctly gets the inline-grip marker, but the document selector cannot apply the inline-block conversion inside the shadow root. The handle therefore ignores its touch-action during a swipe and the browser cancels the drag to scroll.
- evidence: read
- severity: low
- size: function
- cause: inline-grip conversion depends on a rule in a different stylesheet scope
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 7 -->
