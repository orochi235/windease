## An inline pane can claim split and stack drops in the blank space between its line fragments
- where: src/react/dnd/useDropIntentTarget.ts:490 (drawnBox)
- scenario: A CSS-flow pane displayed inline starts near the right edge of one line and wraps onto the left edge of the next. Its bounding rectangle covers blank space. A pointer there can stack onto the pane or split it, depending on the band, even though none of the pane's fragments is under the pointer. The pointer should resolve against the pane actually under it or an insertion seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: union bounds used as painted coverage
- confidence: sure

## A boxless pane's fragments on different flex lines share one drop midpoint
- where: src/react/dnd/useDropIntentTarget.ts:1084 (flowDropResolver)
- scenario: In a 200px-wide wrapping flex row, a 120px-wide pane P precedes a display: contents pane A with two block children of widths 70px and 110px, followed by an 80px-wide pane B. A contributes a block at x=120–190 on the first line and another at x=0–110 on the second. At x=80 on the second line, the pointer is past the midpoint of A's block and should insert between A and B. The resolver merges the two lines through A's union rectangle, tests x=80 against the union midpoint at x=95, and offers the seam between P and A.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one flex track entry per pane instead of per rendered item
- confidence: sure

## A nested custom element can lose touch dragging after a shadow stylesheet changes its display
- where: src/react/dnd/useReorderSources.ts:312 (bindGripDisplay)
- scenario: A display: contents reorder grip contains a custom element with an open shadow root and a button inside. The custom element begins as a block, so it gets the touch-action marker. Editing a style element inside its shadow root to make its host display: contents removes the host box. The display watcher never followed this child's shadow root while it was a block, so it does not refresh or mark the button. A touch that should start reordering can scroll instead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: child shadow style inputs watched only after the child becomes boxless
- confidence: sure

## A repeated minmax grid template can move a negative-line pane's drop seam to an implicit row
- where: src/react/dnd/useDropIntentTarget.ts:791 (cssGridTracks)
- scenario: A CSS-flow grid has two columns, grid-template-rows: repeat(2, minmax(0px, 40px)), and an implicit third row. Pane A is alone on explicit row two with grid-row: -2 / -1, and pane B sits in row three. When the browser exposes the authored repeat expression, trackSizes counts three whitespace-separated tokens as three explicit rows. The resolver therefore assigns A to row three and gives the left half of A a seam before B instead of before A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whitespace tokenization of functional track lists
- confidence: likely

## Files read
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 4 findings, files read: 6 -->
