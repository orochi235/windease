## Locking a reorder child can leave its touch grip claimed until publication
- where: src/react/dnd/useReorderSources.ts:616 (useReorderSources)
- scenario: On a throttled store, set `lock.move` on a visible child with `reorder: true` while publication is delayed. The reorder hook subscribes to publication and its lock snapshot only covers the parent; the wrapper keeps `touch-action: none` until a render. Its pointer handler reads truth and refuses the drag immediately, so a swipe during the delay neither drags nor scrolls. A handle created with `useDragHandle` separately listens for the child's lock event and drops its claim at that point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child lock changes do not invalidate the rendered drag source
- confidence: sure

## Centered panes spanning named grid lines lose seams on most of their rows
- where: src/react/dnd/useDropIntentTarget.ts:656 (gridArea)
- scenario: Use a flow Zone with two columns and three 100px rows. Put a 20px-tall centered pane A in the left column across all three rows using named grid lines, and pane B in the first row of the right column. With child order B, A, the left side of the first row should offer the seam before A because A's authored area covers that row. Named lines are rejected by the area reader, so only A's painted box in the middle row contributes to the tracks. The same point gets the seam before B instead. Numeric lines for the same area give A a seam across all three rows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: named grid lines fall back to painted bounds
- confidence: sure

## A visible pane marked aria-hidden disappears from pointer drop geometry
- where: src/react/dnd/useDropIntentTarget.ts:460 (drawnNodes)
- scenario: A layout overlay marks its own visible tile with `data-node` and `aria-hidden="true"` because an accessible equivalent is rendered separately. The tile remains painted and its lifecycle is visible. Dragging to the tile's split band or stack center omits it from the candidates, so the default resolver inserts instead of targeting the visible tile. An accessibility-only attribute should leave the pointer geometry intact.
- evidence: read
- severity: low
- fix:
- size: line
- cause: accessibility hiding treated as visual hiding
- confidence: sure

## An external stack strip can label a different active tab from the one drawn during a drag
- where: src/react/dnd/useStack.ts:114 (useStack)
- scenario: Render a stack with normal active tab A and an empty zoomed group tab B, with the tab strip outside its layout scope as shown in the README. Supply a collapse policy that leaves B open normally and collapses it while a drag is in flight. The mounted host supplies the drag to layout and shows A when B collapses. The external strip reprojects the layout with `drag: undefined`, so it keeps reporting B as active even though the stack body shows A.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: external projection discards host drag input
- confidence: sure

## Negative grid lines are offset by an implicit row after a nested repeat
- where: src/react/dnd/useDropIntentTarget.ts:791 (cssGridTracks)
- scenario: In a flow grid with two columns, declare `grid-template-rows: repeat(2, minmax(0, 1fr))`, then put one pane in an implicit third row. An aligned pane with `grid-row: -3 / -1` spans the two explicit rows. The parser counts the three whitespace-separated pieces of the authored repeat as three explicit rows. It accepts that count because there are three used rows, so it treats the pane as spanning rows 2 and 3. Row 1 loses the pane's insertion seam and the implicit row gains it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested CSS functions split into track tokens
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 5 findings, files read: 6 -->
