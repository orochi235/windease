## A viewport-filling closed shadow host blocks drags inside itself without a modal
- where: src/react/dnd/pointerDrag.ts:144 (watchModals)
- scenario: Mount a DragHandle in a closed shadow root on a fixed host covering the viewport and drag its pane with no dialog open. Document hit testing retargets the grip's center and all four corners to the closed host. The host contains the grip in the composed tree and exposes no shadowRoot, so closedModalAt treats the ordinary host as a modal backdrop and refuses to begin. Reaching the grip's own shadow root in the subsequent loop cannot undo that refusal.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: closed-shadow hit retargeting mistaken for modal occlusion
- confidence: sure

## Numeric escapes split CSS grid line names at their terminating space
- where: src/react/dnd/gridDropLines.ts:13 (tokens)
- scenario: Define columns with named lines such as [\31 main] 80px [\31 side] 80px, using CSS escapes for names beginning with a digit, and anchor a narrow aligned item to one of those lines. The browser treats the space after the hexadecimal escape as part of the escape. The tokenizer skips only the first digit and splits at the space, so the placement's name can resolve to a different line (for example a separate [main] line earlier in the template). Drop seam occupancy can then use that line if its track is in bounds instead of the item's actual column.
- evidence: read
- severity: low
- fix: src/react/dnd/gridDropLines.ts
- size: function
- cause: CSS escape termination treated as a token separator
- confidence: sure

## A grid area next to a dot cell is assigned to the wrong track
- where: src/react/dnd/gridDropLines.ts:82 (gridLines)
- scenario: Give a three-column grid the valid template area string "left. right" and put a narrow start-aligned pane in grid-area: right. CSS parses left, the dot cell, and right as three cells. Splitting only at whitespace records right in the second column. The drop seam builder accepts that in-bounds authored result and assigns the pane to column two even though the browser paints it in column three.
- evidence: read
- severity: medium
- fix: src/react/dnd/gridDropLines.ts
- size: function
- cause: grid template areas tokenized by whitespace alone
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

<!-- done: 3 findings, files read: 10 -->
