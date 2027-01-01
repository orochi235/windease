## A viewport-filling closed shadow host prevents drag handles inside it from starting
- where: src/react/dnd/pointerDrag.ts:144 (watchModals)
- scenario: Mount a pane and its DragHandle inside a closed shadow root whose host fills the viewport. With no dialog open, the document retargets the hits on the grip and all four corners to that host. closedModalAt treats those hits as proof of a modal backdrop, so an otherwise eligible press never starts dragging.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: closed-root hit retargeting mistaken for modal occlusion
- confidence: sure

## The fallback ghost follows an older popover under a newer modal
- where: src/react/dnd/overlayMount.ts:252 (onToggle)
- scenario: On a document where an app's beforetoggle handler cancels the ghost's showPopover call, start a drag with the fallback ghost. In one task call showPopover on a content popover and then showModal on a dialog. The observer records the dialog first at the microtask checkpoint. The older popover's queued toggle task then moves that popover to the end of observed and mounts the ghost inside it, below the dialog. Both elements remain open, so frame updates keep the wrong parent.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: callback delivery order used as top-layer entry order
- confidence: sure

## CSS grid line names beginning with digits lose their identity
- where: src/react/dnd/gridDropLines.ts:14 (tokens)
- scenario: A CSS grid uses line names written as [\31 st] and [\32 st] for 1st and 2st. The whitespace terminating each CSS hexadecimal escape is part of the identifier spelling. The tokenizer instead splits both names and records st at both lines. For grid-column-start: \32 st, gridEdge overwrites the first token with st and gridEdgeLine matches the first line. The flow drop resolver therefore receives the wrong authored start line for the child.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: incomplete CSS escape tokenization
- confidence: sure

## A named grid span can end on an implicit line on the wrong side of the explicit grid
- where: src/react/dnd/gridDropLines.ts:167 (gridSpanLength)
- scenario: Use two explicit grid columns with a line named stop between them. A child starts at grid-column-start: -5, two lines before the explicit grid, and ends at grid-column-end: span stop. CSS skips the leading implicit lines when searching forward for stop and reaches the named explicit line. The helper counts the very next leading implicit line as stop and gives the drop resolver a one-track area.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: implicit line names applied on both search sides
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

<!-- done: 4 findings, files read: 10 -->
