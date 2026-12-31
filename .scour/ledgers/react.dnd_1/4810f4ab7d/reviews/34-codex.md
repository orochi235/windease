## The fallback ghost mounts below fullscreen when fullscreen starts inside the source dialog
- where: src/react/dnd/overlayMount.ts:131 (fallback)
- scenario: In a browser using the fallback, open a modal dialog, fullscreen a section inside it, then start a drag from a handle inside that section. Initialization adds the fullscreen section to the top-layer list and then pushes the handle's ancestor dialog above it, so the ghost is appended to the dialog outside the fullscreen section and covered by the section. The ghost should mount inside the fullscreen section. The source dialog and fullscreen element are both directly discoverable, and this does not involve overflow clipping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source modal inferred newer than fullscreen
- confidence: sure

## Replacing a pressed icon cancels a drag from a grip that stayed mounted
- where: src/react/dnd/pointerDrag.ts:73 (currentGripPath)
- scenario: A title bar keeps the same DragHandle mounted but replaces its decorative icon in response to pointerdown, for example to show a pressed grip icon. The pointer starts on the old icon. Moving past the threshold refuses the drag because the saved icon is disconnected, even though the grip still owns the press, is visible, and still represents the same movable pane. The same failure affects a hold that arms after the swap. gripShows explicitly allows an icon swap, but the path check short-circuits before it runs.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: function
- cause: all original descendants required to survive the press
- confidence: sure

## The default ghost clamps to the layout viewport while pinch-zoomed
- where: src/react/dnd/defaultDragOverlay.tsx:24 (centerWithin)
- scenario: Pinch-zoom into a wide dashboard and then drag a pane near the right or bottom edge of the visible region. The visible viewport has narrowed and may be offset within the layout viewport. The ghost still clamps against zero and 100vw or 100vh of the layout viewport, allowing the chip to extend beyond the visible edge even when there is room to shift it inward.
- evidence: read
- severity: low
- fix: src/react/dnd/DragProvider.tsx
- size: function
- cause: layout viewport used for visible edge bounds
- confidence: sure

## A cancellation subscriber can leave a drag running after its provider unmounts
- where: src/react/dnd/DragProvider.tsx:115 (DragProvider)
- scenario: A consumer subscribes to the exposed controller and starts a queued drag of another still-registered pane when the current state becomes null. Unmount DragProvider while the first drag is active and keep both pane records in the external store. Cleanup cancels the first drag, and the synchronous subscriber starts the second before cleanup returns. The discarded controller starts another frame loop and window pointer session, with no provider left to tear them down.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: design
- cause: provider teardown allows reentrant drag start
- confidence: sure

## A child layout effect can commit a drop using the previous creation defaults
- where: src/react/dnd/DragProvider.tsx:98 (DragProvider)
- scenario: An app updates splitConfig.gap from 4 to 20 and uses a child's layout effect to commit the pending drop after rendering that update. The child has the reused controller, but child layout effects run before the provider's layout effect applies the new defaults. The split is created with gap 4 and the later update cannot change the committed group.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: design
- cause: reused controller receives committed props after child effects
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

<!-- done: 5 findings, files read: 8 -->
