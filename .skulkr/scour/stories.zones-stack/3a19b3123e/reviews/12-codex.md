## Main's add button creates invisible panels after the grid reaches its item cap
- where: src/react/stories/Playground.stories.tsx:212 (addPanel)
- scenario: Set Main's maxItems to 2 with its two seeded panels still in place. Click + Panel → Main. The button stays enabled and adds panel-3 to the store and snapshot, but the grid leaves it unplaced and the story gives no feedback. Repeated clicks accumulate unseen panels. The toolbar should refuse additions at the configured capacity, as it does for Sidebar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capacity checked only for Sidebar
- confidence: sure

## Paged grid squeezes mobile inbox cards until their labels disappear
- where: src/react/stories/PagedGrid.stories.tsx:57 (makeBoard)
- scenario: At the story's phone layout, drag the board cards back to the inbox, switching pages to collect the last two. The inbox accepts all ten cards, but its 144px section has only about 5px per card after strip padding and gaps. The clipped 24px title bars no longer show the card names. The inbox needs enough space to keep the accepted cards identifiable and operable.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: function
- cause: unbounded admission into a fixed-height squeezing strip
- confidence: sure

## The Playground gutter can shrink the Dock until it has no room for tools
- where: src/react/stories/Playground.stories.tsx:92 (makeStore)
- scenario: Move the Main–Dock gutter to its lower limit with End or by dragging down. The Dock can shrink to 80px, but its title, three checkbox rows, and their padding and gaps consume more than 80px. The flexed tool area below the controls can reach zero height, leaving its seeded tools without a usable drag surface.
- evidence: read
- severity: medium
- fix: src/react/stories/playground.css
- size: function
- cause: pane floor excludes controls and minimum usable tool area
- confidence: sure

## Dropping a flowed tile on the page switcher moves it to the end of the current page
- where: src/react/stories/Pages.stories.tsx:241 (beforeTileUnder)
- scenario: On the first page, drag tile 1 onto the Page 2 number and release. The switcher lies below all the tile rectangles, so the resolver counts every other drawn tile and commits an end-of-page reorder while staying on page 1. The page-navigation controls should be outside the tile reorder surface.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the insertion resolver counts rows through the page bar
- confidence: sure

## Pack's rotation marker covers part of the dimension it annotates
- where: src/react/stories/Pack.stories.tsx:91 (PackOverlay)
- scenario: Choose Shelf at width 180 with Rotate enabled. The 200×150 box turns and receives a ↻ marker at its upper-left corner. The marker paints over the left edge of the displayed 200×150 title, where the chrome prints the original width. The marker and dimension should both be readable.
- evidence: read
- severity: low
- fix: src/react/stories/pack.css
- size: line
- cause: rotation marker and dimension title occupy the same corner
- confidence: likely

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
