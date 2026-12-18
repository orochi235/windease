## The overlay context omits the drop intent access documented for custom split previews
- where: src/react/dnd/DragProvider.tsx:180 (DragOverlayPortal)
- scenario: An app follows README.md's split preview guidance, sets `splitPreview="none"`, and reads `intent` from the `dragOverlay` callback's context. Destructuring it fails TypeScript checking and the key is absent at runtime. The callback receives the intent under `hover.intent`.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: documentation names the wrong context field
- confidence: sure

## Popovers in unrelated shadow roots can cover the active drag ghost
- where: src/react/dnd/DragProvider.tsx:306 (useOverlayMount)
- scenario: Start a drag in the ordinary document and hover a toolbar web component whose shadow root has no registered drop layer. If the toolbar opens a native popover on hover, its later top-layer entry covers the ghost where they overlap. The popover's non-composed toggle event stays inside the toolbar shadow root, and the provider only listens in the document and the controller's source and drop-layer roots.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the overlay only tracks top-layer changes in known roots
- confidence: likely

## The fallback overlay can move away from a stationary pointer during scrolling
- where: src/react/dnd/DragProvider.tsx:373 (useOverlayMount)
- scenario: In a browser using the fallback, start a drag on a page whose body has a transform, hold the mouse still over a non-target, and scroll the page with the wheel. The body's viewport origin moves while the overlay retains the inverse transform computed for the old origin. The controller's scroll refresh can preserve the cursor and hover, so the effect does not realign the overlay and the chip drifts with the page until the pointer moves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: alignment depends on cursor changes instead of containing-block motion
- confidence: sure

## Long titles are cut off on the default drag ghost
- where: src/react/dnd/defaultDragOverlay.tsx:19 (defaultDragOverlay)
- scenario: Drag a node with a long descriptive title on a phone-width viewport. The ghost centers an unbounded, unwrapped line on the pointer, so even from the middle of the screen parts of the label can extend past both edges with no wrapping or ellipsis.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded single-line label centered at the pointer
- confidence: sure

## Losing active pointer capture can strand a drag when release happens in another document
- where: src/react/dnd/pointerDrag.ts:327 (trackPress)
- scenario: Start dragging a grip in an editor that also manages pointer capture. The editor takes capture on a subsequent pointer move, then removes its capture element during a preview update. Move over an iframe and release there. The drag's original window cannot see that release and need not blur on mouseup. Capture loss is ignored and the pointerout handler only abandons pending presses, so the active overlay and session can persist after release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active drag teardown depends on release reaching the original window
- confidence: likely

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 5 findings, files read: 7 -->
