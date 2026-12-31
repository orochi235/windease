## A refused threshold crossing suppresses a click only if a move event reported it
- where: src/react/dnd/pointerDrag.ts:601 (trackPress)
- scenario: Press a grip in a modal, then let the app lock the pane before release. Release on a wide grip beyond the threshold without an intervening sample beyond it. The release path attempts to start, gets refused, and lets the grip's click through. If one move sample had reported the same crossing before release, the refusal path would have consumed that click.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: release path ignores an unsuccessful threshold-triggered begin
- confidence: sure

## A named grid span can stop at an implicit line on the wrong side of the explicit grid
- where: src/react/dnd/gridDropLines.ts:168 (gridSpanLength)
- scenario: Declare two explicit columns with a line named `end` at their far edge. Set an item's grid column to `-5 / span end`, which starts it two tracks before the explicit grid. Searching forward, CSS reaches the named far edge. The drag geometry instead counts the first leading implicit line as `end` and estimates a one-track area. This can misidentify the column of an aligned item whose painted box does not reveal its full grid area.
- evidence: read
- severity: low
- fix: src/react/dnd/gridDropLines.ts
- size: line
- cause: named span search counts implicit lines on both sides
- confidence: likely

## A text-only boxless grip stops dragging when its text is wrapped in another boxless element
- where: src/react/dnd/pointerDrag.ts:126 (gripShows)
- scenario: Use the documented custom grip hook on a `display: contents` wrapper containing a `display: contents` span around its title. Press the visible title and move beyond the threshold. Both elements are filtered out by the initial visibility test because they are boxless, and the text fallback inspects only immediate rendered children, so the drag is refused. Putting the same text directly under the grip lets it drag.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: text visibility fallback does not descend through boxless wrappers
- confidence: sure

## CSS hex escapes can make two distinct grid line names resolve to the same line
- where: src/react/dnd/gridDropLines.ts:14 (tokens)
- scenario: Define columns with line names `\31 -col` and `\32 -col` (the CSS spellings of names starting with 1 and 2) and place a pane at the second name. CSS consumes the space as part of each hex escape. The parser instead splits at it, assigns both lines the name `-col`, and reads the pane's placement as `-col`, so the geometry resolves the first line. A pane whose painted bounds do not uniquely identify its area can be mapped to the wrong drop track.
- evidence: read
- severity: low
- fix: src/react/dnd/gridDropLines.ts
- size: function
- cause: tokenizer consumes one escaped character instead of a CSS escape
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
