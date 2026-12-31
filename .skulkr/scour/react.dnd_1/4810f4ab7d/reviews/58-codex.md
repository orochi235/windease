## Escaped CSS grid line names can resolve to a different line
- where: src/react/dnd/gridDropLines.ts:13 (tokens)
- scenario: In a CSS flow grid, put [start] on the first line and [\31 start] (the line named 1start) on the second, then use grid-column-start: \31 start for a narrow start-aligned pane. The tokenizer splits the escaped identifier at the space that terminates the hex escape. The pane is resolved against the earlier line named start, so the drop calculation can assign the pane to a track the browser did not put it in.
- evidence: read
- severity: low
- fix:
- size: function
- cause: escape terminator treated as a token separator
- confidence: sure

## A named grid span counts implicit lines on the wrong side of the explicit grid
- where: src/react/dnd/gridDropLines.ts:168 (gridSpanLength)
- scenario: In a flow grid with two explicit columns and an [edge] line between them, set a pane to grid-column: -6 / span edge. The start is three lines before the explicit grid. As the span searches forward, the two intervening implicit lines before the explicit grid do not count as edge. The browser spans to the named explicit line, but the drop calculation stops at the first implicit line and omits the other tracks the pane spans.
- evidence: read
- severity: low
- fix:
- size: line
- cause: implicit names applied on both sides of the explicit grid
- confidence: sure

## The fallback ghost stays beneath a preexisting popover when the pointer enters it
- where: src/react/dnd/overlayMount.ts:161 (resolveMount)
- scenario: Open a manual popover, then start a drag on the page beside it. An app-level beforetoggle handler allows the app's own popovers and cancels the ghost's opening, activating the fallback covered by dragOverlay.test.tsx. With no top layer under the source, the fallback mounts at the body and sets provisional to false. Moving into the existing popover produces no new toggle or DOM mutation, so the frame loop skips hit-testing and the ghost stays behind the popover.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback mount considered settled before the pointer enters an existing layer
- confidence: sure

## Hold-to-drag handles disable text selection in nested editable content
- where: src/react/dnd/useDragHandle.ts:207 (useDragHandle)
- scenario: Put a contenteditable title in a DragHandle with touchScroll="hold" and load the shipped stylesheet. A press on the title correctly declines to arm the drag, but the grip still matches the hold rule that applies user-select: none. In browsers where that rule propagates to the editor, users cannot select text there as the DragHandle contract promises.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: function
- cause: selection suppressed for the entire hold grip
- confidence: likely

## Large CSS grids truncate the explicit track count used for drops
- where: src/react/dnd/gridDropLines.ts:53 (gridTrackList)
- scenario: Use a flow grid with 1,440 explicit one-minute columns declared inline as repeat(1440, 1px), with one pane anchored at 1 / 2 and another at -2 / -1. In a browser that lays out all 1,440 columns and exposes the repeat in the authored template, the drop calculation uses 1,000 explicit columns. No inferred implicit offset can place both panes on their browser-assigned tracks, so at least one contributes the wrong insertion seams.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeat expansion capped below the used grid's track count
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/gridDropLines.ts
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 5 findings, files read: 10 -->
