## The phone inbox compresses accepted cards until their drag labels disappear
- where: src/react/stories/PagedGrid.stories.tsx:57 (makeBoard)
- scenario: At the story's 375px phone viewport, move all six first-page cards into the inbox with the two seeded cards → the inbox accepts all eight. In its 144px mobile frame, the strip subtracts padding and seven gaps and squeezes each 60px preferred row to about 9px. The card clips its 24px drag bar, leaving only its top edge and cutting off the card label. Accepted cards should retain usable, identifiable drag handles.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: function
- cause: uncapped squeeze layout in a fixed-height mobile inbox
- confidence: sure

## Page Down loses its shortcut scope when the focused window leaves the page
- where: src/react/stories/Pages.stories.tsx:74 (PageBar)
- scenario: Focus Mail's pane, then press Page Down twice → the first press shows Music and removes the focused Mail wrapper, so the next press goes to the document outside the story listener and never reaches Notes. Consecutive page shortcuts should continue to work after the current page's focused pane is removed.
- evidence: read
- severity: medium
- fix: src/react/stories/Pages.stories.tsx
- size: function
- cause: changing the page unmounts the shortcut's focused descendant
- confidence: likely

## Dropping a tile on the page switcher silently reorders it
- where: src/react/stories/Pages.stories.tsx:241 (beforeTileUnder)
- scenario: Drag tile 1 over a numbered page button and release → the full container's drop target still calls the resolver, which counts every tile on the current page as preceding the pointer and moves tile 1 to the end of that page. A release over the navigation controls should leave the tile order alone.
- evidence: read
- severity: low
- fix: src/react/stories/Pages.stories.tsx
- size: function
- cause: custom drop intent includes the page navigation band
- confidence: sure

## Main's Add button creates panels the configured grid cannot show
- where: src/react/stories/Playground.stories.tsx:214 (addPanel)
- scenario: Set Main's maxItems to 2 with both seeded panels present, then press + Panel → Main → the story registers Panel 3 but the grid never places it, so it appears only in snapshots or after capacity frees up. Dragging a third panel into Main is refused and the corresponding Sidebar add button honors its cap. Main should also refuse the over-capacity addition.
- evidence: read
- severity: medium
- fix: src/react/stories/Playground.stories.tsx
- size: function
- cause: toolbar capacity guard only checks Sidebar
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
