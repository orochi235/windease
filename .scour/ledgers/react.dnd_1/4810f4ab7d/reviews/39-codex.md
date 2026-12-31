## Fallback ghost can mount below fullscreen content when the drag starts inside a modal
- where: src/react/dnd/overlayMount.ts:131 (useOverlayMount)
- scenario: In a browser using the fallback, open a modal and then fullscreen a workspace element inside it. Start dragging a panel inside that fullscreen workspace. The initial fallback adds the fullscreen element, then moves the source's ancestor modal to the end of the top-layer list. The ghost mounts as a sibling of the fullscreen workspace inside the older modal, where the fullscreen surface can cover it. It should mount in the fullscreen workspace.
- evidence: read
- severity: low
- fix: src/react/dnd/overlayMount.ts
- size: function
- cause: source modal is ranked above its fullscreen descendant
- confidence: sure

## Replacing a pressed icon cancels the drag even when its handle stays visible
- where: src/react/dnd/useDragHandle.ts:160 (useDragHandle)
- scenario: A title-bar grip swaps its idle icon for a pressed icon in response to pointerdown, keeping the same wrapper and pane. When the mouse then crosses the threshold, the disconnected former icon makes currentGripPath return false, so the drag never begins. The visible grip still owns the press, which is the icon-swap case gripShows explicitly allows.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/pointerDrag.ts, src/react/dnd/useReorderSources.ts
- size: function
- cause: ownership validation requires the entire original descendant path to survive
- confidence: sure

## A pending hold can pick up a pane behind a newly opened modal
- where: src/react/dnd/pointerDrag.ts:88 (gripShows)
- scenario: Hold a finger still on a touchScroll="hold" grip while an app callback opens a native modal elsewhere in the document. The modal makes the grip inert without setting an inert attribute or hiding it. When the hold timer fires, gripShows still accepts it and the pane starts dragging behind the modal. The pending hold should be refused once the grip is outside the interactive modal.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: visibility predicate misses native modal inertness
- confidence: sure

## A later tap can let the drag's delayed click through and lose its own click
- where: src/react/dnd/pointerDrag.ts:161 (swallowNextClick)
- scenario: On a touch browser that dispatches delayed compatibility clicks as MouseEvents without pointerId, finish a drag and quickly tap the same spot with a new touch. If both releases occur before the first click is delivered and the clicks arrive in release order, the drag click matches the saved later release and is allowed. The tap's click then has no saved release and is swallowed. The drag release should be suppressed and the deliberate tap should activate.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: design
- cause: ambiguous legacy clicks are always credited to a later release first
- confidence: likely

## A long drag retains disconnected shadow trees from unmounted targets
- where: src/react/dnd/overlayMount.ts:207 (useOverlayMount)
- scenario: Keep a drag active while auto-scrolling a virtualized list whose mounted drop targets live in per-row shadow roots. As rows unmount and new rows register, every root previously seen stays strongly referenced in seen, including roots with disconnected hosts and all their descendants. Memory grows with the rows visited until release. Disconnected trees should become collectible during the drag.
- evidence: read
- severity: low
- fix: src/react/dnd/overlayMount.ts
- size: function
- cause: seen roots accumulate even after their hosts disconnect
- confidence: sure

## A drag can restart on a controller during provider teardown
- where: src/react/dnd/DragProvider.tsx:115 (DragProvider)
- scenario: A consumer uses the public controller subscription to start the next queued drag when state becomes null. Unmount just the DragProvider, or replace its strategy registry during an active drag, with the source still registered in the store. The cleanup's cancel synchronously emits null and the callback can begin a new session on the departing controller. That session retains its window listeners and frame loop after teardown until a separate gesture event ends it.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragProvider.tsx, src/dnd/DragController.ts
- size: design
- cause: teardown cancels a session without closing the controller to new sessions
- confidence: sure

## Files read
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 8 -->
