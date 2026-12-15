## The pocket label covers the dimensions on a pocketed box
- where: src/react/stories/Pack.stories.tsx:293 (PocketOverlay)
- scenario: Open Pocket with its default shelf strategy and small boxes. The pocket outline starts at the top-left of the hull of those boxes, and its absolutely positioned label starts at that same corner, over the first box. The label extends into the small box's centered dimension text. The pocket annotation and the box dimensions should both be readable.
- evidence: read
- severity: low
- fix: src/react/stories/pack.css
- size: line
- cause: pocket annotation placed inside the occupied hull
- confidence: likely

## Page shortcuts cancel a drag even when the page cannot change
- where: src/react/stories/Pages.stories.tsx:58 (PageBar)
- scenario: Start moving a tile on the first page of Flowed and press Page Up while the pointer is held. PageBar cancels the drag, then the strategy clamps the previous-page request to the page already shown. The subsequent pointer release cannot complete the move even though the page never changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation precedes checking for an actual page change
- confidence: sure

## Adding a panel to a capped Main grid creates an invisible panel
- where: src/react/stories/Playground.stories.tsx:207 (Playground)
- scenario: Set Main's maxItems to 2 with the two initial panels still present. Dragging a third panel into Main is refused by the grid, but clicking + Panel → Main still registers and shows a third node in the store. The grid leaves it unplaced, so the button appears to do nothing and the new panel has no on-screen Close control. The add action should respect Main's capacity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: add-time capacity guard is limited to Sidebar
- confidence: sure

## Files read

src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx
src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 3 findings, files read: 10 -->
