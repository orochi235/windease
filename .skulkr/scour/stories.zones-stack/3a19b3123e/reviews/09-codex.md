## A drop in an occupied cell or gutter silently inserts into a different cell
- where: src/react/stories/PagedGrid.stories.tsx:46 (makeBoard)
- scenario: On page 2, drag new-1 from the inbox onto room-1's occupied top-left cell. Grid cell targeting returns no cell, but the board falls back to ordinary insertion and capacity accepts the third card. Grid flow then places it in another cell. A cell-drop board should refuse an incoming drop that cannot use the pointed cell.
- evidence: read
- severity: medium
- size: line
- cause: cell targeting without the refuse fallback policy
- confidence: sure

## An incoming desktop window can cover another window's page menu
- where: src/react/stories/Pages.stories.tsx:93 (makeDesktops)
- scenario: On page 1, drop photos from the inbox near the bottom of the desktop, below the existing windows. The insert puts it above mail in paint order, but it has no coordinates, so desktop cascade puts it at (0, 0). Its 180×110 box covers mail's page selector. Clicking the visible right edge of mail leaves it behind photos. The story should let a user bring a covered window forward to reach its advertised page menu.
- evidence: read
- severity: medium
- size: function
- cause: cascaded arrivals with no raise or free movement
- confidence: sure

## Add Panel creates an invisible panel when Main is at capacity
- where: src/react/stories/Playground.stories.tsx:205 (Playground)
- scenario: With the two seeded panels in Main, set its maxItems to 2 and click + Panel → Main. The button still registers and shows Panel 3 in the store, but grid leaves it unplaced, so the click appears to do nothing and the panel has no close control. Repeated clicks accumulate more such panels in the snapshot. The add control should respect Main's capacity, as the Sidebar add control does.
- evidence: read
- severity: medium
- size: function
- cause: add handler checks admission for Sidebar only
- confidence: sure

## A Playground snapshot names the Sidebar's strip layout stack
- where: src/react/stories/Playground.stories.tsx:81 (makeStore)
- scenario: Resize the Sidebar gutter, then use Snapshot and render the deserialized store elsewhere with the usual strategy mappings for strip, grid and stack. The stored Sidebar strategy ID resolves to stackStrategy, which draws an active pane instead of the vertical strip and does not interpret the strip arrangement. The snapshot should identify the layout the story actually used.
- evidence: read
- severity: medium
- size: line
- cause: story-local alias shadows the stack strategy ID
- confidence: sure

## The pocket caption overlaps the dimensions it is meant to annotate
- where: src/react/stories/Pack.stories.tsx:293 (PocketOverlay)
- scenario: In the shelf Pocket story, set Smalls to 1 and leave Pocket Under at 40. The hull is the sole 28×24 tile. The caption starts at the top-left inside that tile and draws over its centered two-line 28×24 label. The caption needs room outside the tile so both labels remain legible.
- evidence: read
- severity: low
- fix: src/react/stories/pack.css
- size: line
- cause: caption drawn inside a hull that can be one tiny tile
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

<!-- done: 5 findings, files read: 10 -->
