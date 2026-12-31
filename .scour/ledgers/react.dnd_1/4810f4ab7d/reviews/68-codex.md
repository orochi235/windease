## Wrapped-flow seam lookup can take quadratic time on every hover
- where: src/react/dnd/flowSeams.ts:160 (seamInLines)
- scenario: A wrapping flex container has hundreds of narrow panes per row. Move the pointer into the gap between two panes on one row, where there is no front pane and the row has many boxes under the cursor's cross coordinate. The loop calls under.includes for each pane and scans progressively farther into under for panes on that same row, so seam lookup makes quadratic comparisons during pointermove. Membership can be indexed once and overlap with all under boxes can be tested from the cross-axis extrema.
- evidence: read
- severity: medium
- fix: src/react/dnd/flowSeams.ts
- size: function
- cause: repeated linear row membership and overlap queries
- confidence: sure

## A mixed-unit CSS row gap lands on the wrong side of a wrapped row
- where: src/react/dnd/flowSeams.ts:200 (flowDirection)
- scenario: A two-column CSS grid is 400px tall and has row-gap: calc(10% + 10px). Two 100px cells fill the first row, and the second row starts at y=150. Hover over the first column at y=110. The computed gap remains a calc expression, so parseFloat yields NaN and the code reads it as zero. The cursor is treated as nearest to the first row and can insert before its first pane. The same 50px gutter expressed as row-gap: 50px inserts before the second row.
- evidence: read
- severity: medium
- fix: src/react/dnd/flowSeams.ts
- size: function
- cause: numeric prefix parsing of the computed CSS gap
- confidence: sure

## A pending drag suppresses selection started by another pointer
- where: src/react/dnd/pointerDrag.ts:466 (trackPress)
- scenario: Hold a pen still on a drag grip below the movement threshold, then use the mouse to select text outside the grip. The pending press's window capture listener prevents the mouse's selectstart even though the mouse owns its own press and never touched the grip. The adjacent native-drag guard already leaves an unrelated mouse gesture alone in this sequence.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: selection suppression tests press eligibility without testing ownership
- confidence: sure

## Dismissing a corner overlay can make a shadow grip falsely detect a modal
- where: src/react/dnd/pointerDrag.ts:190 (watchModals)
- scenario: A full-viewport shadow host contains a hold-to-drag grip. A document-level fixed notification covers one viewport corner when the grip is pressed and expires before the hold timer fires. Document hit-testing initially retargets the grip to its shadow host, so the document baseline has neither a proven grip hit nor a four-corner host. After the notification disappears, all four corners hit the host and closedModalAt reports a new modal. The hold is refused even though the grip is still interactive and no dialog opened.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: newly uniform corner hits interpreted as proof of a modal
- confidence: sure

## Aligned cards on the same wrapping flex line can resolve to different lines
- where: src/react/dnd/flowSeams.ts:116 (seamInLines)
- scenario: A 200px-wide flex container wraps three 100px cards into two 100px-high lines. On the first line, the 20px-high card A is aligned to the start and the 20px-high card B to the end. Hover at x=190, y=10. A is the only card that reaches that y, and B is excluded because its box has no cross-axis overlap with A. The insertion lands between A and B, although the cursor is past B's midpoint on the same flex line and should insert between B and the next line's card.
- evidence: read
- severity: medium
- fix: src/react/dnd/flowSeams.ts
- size: design
- cause: item box overlap used as flex line membership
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
<!-- done: 5 findings, files read: 11 -->
