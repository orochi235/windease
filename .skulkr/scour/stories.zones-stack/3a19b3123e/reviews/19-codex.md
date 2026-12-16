## The paged grid can put its rightmost drop cells outside the Ladle story pane
- where: src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)
- scenario: Open the story with Ladle's navigation visible at a browser width above 760px and a story pane narrower than 760px. The row stays 760px wide and can put the rightmost drop cells outside the visible pane. The inbox and board should stack when their available width runs out.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: function
- cause: viewport breakpoint ignores width consumed by the story host
- confidence: likely

## Dropping a tile onto a page switcher reorders the current page
- where: src/react/stories/Pages.stories.tsx:241 (beforeTileUnder)
- scenario: Drag tile 1 to either numbered page button and release. The pointer is below every tile, so the resolver counts all drawn tiles and inserts tile 1 after the current page's other tiles. The switcher should refuse a tile drop so a release over navigation leaves the order alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the drop resolver treats the page switcher as space after the final row
- confidence: sure

## The Playground adds panels that its Main zone cannot display
- where: src/react/stories/Playground.stories.tsx:212 (Playground)
- scenario: Leave the two seeded panels in Main and set its maxItems to 2. A drag into Main is refused, but clicking + Panel → Main registers another visible child that the grid leaves unplaced. Repeated clicks accumulate inaccessible panels that appear when the cap is raised. The add button should refuse the same over-capacity arrival.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: add handler checks Sidebar capacity only
- confidence: sure

## The parallel-zones pointer demo puts the destination column offscreen on a phone
- where: src/react/stories/ParallelZonesDnd.stories.tsx:126 (DragBetween)
- scenario: Open the story at a 375px phone viewport. The fixed 720px row puts the start of the right drop zone beyond the viewport. A user can see the left drag sources or scroll to the right destination, but cannot perform the advertised direct cross-zone gesture on that screen. The story should keep both zones reachable during the gesture.
- evidence: read
- severity: medium
- fix: src/react/stories/parallel-zones-dnd.css
- size: function
- cause: fixed-width side-by-side zones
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
