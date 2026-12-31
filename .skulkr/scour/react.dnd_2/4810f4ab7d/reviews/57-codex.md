## A nested flowed pager exposes tabs from other inner pages
- where: src/react/dnd/useStack.ts:143 (useStack)
- scenario: Wrap a flowed stack pager in an assigned pager and put two visible tabs on the same outer page. The inner pager puts them on separate pages because the stack reports its inactive tab as unplaced. The outer pager overwrites both inner `channels.page` values with the same outer page number. The tab model lists both tabs even though its flowed-page filter is meant to list only tabs on the page being shown.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts
- size: design
- cause: the tab filter uses a page channel overwritten by the outer pager
- confidence: sure

## An absolutely positioned pane can change a block-flow drop into a horizontal reorder
- where: src/react/dnd/useDropIntentTarget.ts:390 (useDropIntentTarget)
- scenario: In a block-flow zone, put two 100px-wide cards in a vertical column and an absolutely positioned pane immediately to the right of the first card, overlapping its vertical span. Put that pane next to the first card in child order. Axis inference sees the side-by-side pair and chooses x. The resolver removes the absolute pane from the insertion seams but still uses the horizontal axis. A drop in the upper-right of the first card inserts after it instead of before it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: axis inference includes panes excluded from flow seams
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts
src/react/dnd/watchDragLocks.ts

<!-- done: 2 findings, files read: 7 -->
