## The page shortcut captures Page Up and Page Down outside the story
- where: src/react/stories/Pages.stories.tsx:53 (PageBar)
- scenario: Open Desktops or Flowed, focus a link or button in Ladle's surrounding UI, and press Page Down. The story prevents the browser's default paging, cancels its drag, and advances its page even though focus is outside the example.
- evidence: read
- severity: low
- fix:
- size: function
- cause: window-wide key handling with no story scope
- confidence: sure

## The flowed grid rejects every drop on a one-tile page
- where: src/react/stories/Pages.stories.tsx:209 (beforeTileUnder)
- scenario: Add two tiles to the initial 23, switch to page 3, and drag tile 25 into the unused space on its own page. The target filters out the source, leaving no rects, so the story marks the drop rejected everywhere on that page. The drop should resolve to the tile's existing position as a no-op. The existing browser test checks that the tile stays on the page, which also passes on rejection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty target rect list treated as rejection
- confidence: sure

## The paged grid accepts a card dropped on the page switcher
- where: src/react/stories/PagedGrid.stories.tsx:46 (makeBoard)
- scenario: Switch to page 2, then drag new-1 from the inbox and release over a page-number button. The page strategy returns no cell for the switcher band, but the story enables cell targeting without requiring a cell. The drag falls back to an index insertion and the card lands in the first available cell on page 2, even though the pointer never selected a cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cell targeting configured without drop.fit refusal
- confidence: sure

## The Main add button creates invisible panels at the grid cap
- where: src/react/stories/Playground.stories.tsx:205 (Playground.addPanel)
- scenario: Set Main's maxItems to 2 with its two initial panels still present and click + Panel → Main. The handler registers and shows panel-3, but the grid withholds it. The button stays enabled and repeat clicks accumulate more invisible panels, which then appear when the cap is raised. A drag into the same full grid is refused, and the analogous Sidebar button disables at capacity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: add capacity guard only covers Sidebar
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

<!-- done: 4 findings, files read: 10 -->
