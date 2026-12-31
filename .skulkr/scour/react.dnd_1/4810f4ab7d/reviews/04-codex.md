## A transformed body shifts the default ghost away from the cursor
- where: src/react/dnd/defaultDragOverlay.tsx:22 (BASE_STYLE), src/react/dnd/DragProvider.tsx:165 (DragOverlayPortal)
- scenario: Mount the app under a body with `transform: translateX(40px)` or a scale. The body becomes the fixed-position containing block for the portaled ghost. Its left and top still use viewport coordinates, so the chip is displaced or scaled relative to the pointer. It should follow the cursor in viewport coordinates.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: viewport coordinates applied inside a transformed containing block
- confidence: sure

## Concurrent providers can display the wrong drag cursor
- where: src/react/dnd/DragProvider.tsx:151 (DragOverlayPortal)
- scenario: Put two independent providers in one document on a touchscreen laptop. Hover a rejected target with a mouse drag in the first provider, then start a touch drag with the other provider while keeping the mouse button down. Both append a universal cursor rule of equal priority to the same head. The touch session's newer grabbing rule wins for the entire document, overriding the mouse drag's rejection cursor.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: independent sessions write competing document-wide cursor rules
- confidence: sure

## An inline DragHandle loses direct touch dragging
- where: src/react/dnd/DragHandle.tsx:40 (DragHandle)
- scenario: Use `<DragHandle style={{ display: 'inline' }}>` for a grip embedded in a line of text inside a scrolling page. The component sets `touchAction: 'none'` on the inline div. The browser ignores touch-action on a non-replaced inline box and can begin scrolling and cancel the pointer. With touchScroll omitted the grip should claim that touch for dragging.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: touch-action applied to a box type that does not honor it
- confidence: sure

## Cleanup during drag startup can leave selection disabled
- where: src/react/dnd/pointerDrag.ts:216 (trackPress begin)
- scenario: A host listens through the public controller and uses flushSync on drag start to replace the pressed grip with different chrome while keeping the source registered. tryBegin publishes synchronously, so the old grip's layout cleanup disposes the press while begun is false. On return begin still takes pointer capture and adds the selection listener and state subscription. The stopped flag now prevents all later cleanup, even after the controller's release fallback ends the drag. Selection and the subscription should be restored when the session ends.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: startup installs listeners after reentrant disposal
- confidence: sure

## A pending explicit drag can start after its pressed content changes owners
- where: src/react/dnd/useDragHandle.ts:114 (useDragHandle canBegin)
- scenario: Press a button inside an explicit grip, then let the app replace that button or move it into a nested reorder source during a hold or before the threshold. Keep the original grip mounted with the same node ID. The pending press still starts the outer node's drag because the callback checks the grip and store node but never revalidates the original target. The original gesture should be abandoned when its target leaves the grip's ownership.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: press ownership checked only on pointerdown
- confidence: sure

## The default ghost is hidden under a modal dialog
- where: src/react/dnd/DragProvider.tsx:165 (DragOverlayPortal)
- scenario: Put a drag-enabled list in a native dialog opened with showModal and drag a row inside that dialog. The body portal paints in the regular document below the dialog and its backdrop. The default ghost never appears above the list regardless of its z-index. The ghost should render in the active top-layer surface.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: overlay always mounts below the browser top layer
- confidence: sure

## Stopping dragstart propagation lets the native gesture take over a pointer drag
- where: src/react/dnd/useDragHandle.ts:137 (useDragHandle onDragStart)
- scenario: Use an image or link as an explicit grip's content, with its own dragstart handler that stops propagation to isolate it from application-wide handlers. Pointerdown still reaches and arms the grip, but the browser's subsequent native dragstart never reaches the grip's bubble handler. On WebKit the pointer session can freeze when the native drag takes over. The grip should suppress the native drag when it has taken the press.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: native drag prevention depends on descendant bubbling
- confidence: likely

## A new pointer can disarm suppression of an earlier touch's delayed click
- where: src/react/dnd/pointerDrag.ts:97 (swallowNextClick)
- scenario: On a touch browser with delayed compatibility clicks, release a held drag over a clickable grip, then press elsewhere with another finger or a mouse before the earlier touch's click arrives. Any pointerdown removes the earlier click guard, even with a different pointer ID and at an unrelated location. The compatibility click from the completed drag can now activate the grip. It should remain suppressed without blocking the new pointer's click.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: click guard expires on unrelated pointerdown
- confidence: sure

## Restarting a drag of the same node can leave its old pointer in control
- where: src/react/dnd/pointerDrag.ts:207 (trackPress ours), src/react/dnd/pointerDrag.ts:229 (trackPress begin)
- scenario: Start a handle drag, then cancel it from host code while the pointer is still down. A previously registered controller subscriber responds to the idle notification by synchronously starting an imperative drag for the same node. The nested emission supersedes the idle notification before the press listener sees it, then the listener sees the same dragging ID and keeps tracking. The old pointer can now steer or drop the replacement session. Only the press that began the current session should control it.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: ownership keyed by node ID instead of session identity
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 9 findings, files read: 7 -->
