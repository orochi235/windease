## A calculated flex gap is treated as zero when choosing an insertion seam
- where: src/react/dnd/flowSeams.ts:198 (flowDirection)
- scenario: A wrapping flex drop target uses row-gap: calc(5% + 8px) and has two rows of panes → the computed mixed-unit calc string parses as NaN and becomes zero, so a drop in the first half of the actual gutter uses the previous row's nearest pane instead of inserting before the next row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: computed CSS length parsed as a plain number
- confidence: sure

## An obliquely rotated flex row can reverse the insertion side of a pane
- where: src/react/dnd/flowSeams.ts:169 (seamInLines)
- scenario: Rotate a horizontal CSS flow zone by 30 degrees and point at local (55, 90) inside a 100 by 100 pane → the cursor is right of the pane's local midpoint, but its screen x is about 16px left of the screen bounding box's center, so the seam inserts before the pane instead of after it.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: pane-side comparison in screen axes for oblique frames
- confidence: sure

## A pending touch hold blocks mouse text selection elsewhere in the window
- where: src/react/dnd/pointerDrag.ts:466 (trackPress)
- scenario: On a touchscreen laptop, leave a finger resting on a hold-to-drag grip while starting to select text in an unrelated editor with the mouse → the pending touch's capture listener prevents the editor's selectstart because it checks the touch grip's eligibility and never checks the selection origin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: window-wide selection suppression during an undecided press
- confidence: sure

## Dismissing every open popover can hide the ghost for the rest of a drag
- where: src/react/dnd/overlayMount.ts:310 (useOverlayMount)
- scenario: While a drag is active, an app-level dismiss action calls hidePopover() on its document's open popovers → the overlay's manual popover closes too. Its toggle is ignored as an overlay event, its host remains connected, and further pointer moves cannot reopen it. The ghost should remain visible during the drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the host's unexpected close is indistinguishable from a self-issued toggle
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/flowSeams.ts
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/paneGeometry.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 4 findings, files read: 11 -->
