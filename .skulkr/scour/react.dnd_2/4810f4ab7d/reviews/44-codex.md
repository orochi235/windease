## Wrapped flex hit-testing merges rows when invisible items still consume space
- where: src/react/dnd/useDropIntentTarget.ts:1103 (flowDropResolver)
- scenario: In a 300px-wide wrapping flow Zone, give five non-shrinking panes widths 80, 130, 100, 80 and 80px, with the second and third set to CSS `visibility: hidden`. With start alignment, the first row draws A at x=0 and the second draws D and E at x=100 and x=180. Drop at x=220 on the first row. The resolver counts only visible boxes and merges the two rows because their surviving main-axis intervals advance and fit within 300px. It inserts after E instead of at the first row's seam after A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inferred flex line capacity excludes invisible layout items
- confidence: sure

## Reorder grips keep claiming touches while a new lock waits for publication
- where: src/react/dnd/useReorderSources.ts:521 (useReorderSources)
- scenario: In a throttled store, lock `dragOut` on a scrollable reorder list's parent while publication is deferred. The pointer handler immediately refuses a drag from truth, but the mounted rows keep their `touch-action: none` style or handle claim until a published update causes React to render. A finger swipe on a locked grip can neither drag nor scroll. The explicit drag handle already listens to committed lock events so the browser's touch policy tracks the permission immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: truth-based touch ownership only observes published store updates
- confidence: sure

## A fragmented inline flow pane can receive a stack drop outside every painted fragment
- where: src/react/dnd/useDropIntentTarget.ts:498 (drawnBox)
- scenario: In a flow Zone with `stackOnDrop`, render a pane as an inline element whose text starts near the right edge of the first line and ends near the left edge of the second. Hover the center of its bounding rectangle in the empty part of either line. Its sole element is measured as one bounding box, so `frontmostChild` treats the empty space as a hit and resolves a stack onto the pane. The pointer should only get a stack intent over one of the pane's actual fragments.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element fragments collapsed to a single hit rectangle
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 3 findings, files read: 6 -->
