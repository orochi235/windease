## Dragging the only tile on a later page moves it to page one
- where: src/react/stories/Pages.stories.tsx:203 (beforeTileUnder)
- scenario: Add two tiles to the 23-tile Flowed story. The grid holds 12 per page, so tile 25 is alone on page 3. Drag it to blank space on page 3 and release. The resolver receives no remaining rects and visibleIndex(0) returns 0, moving tile 25 ahead of tile 1 and pushing tile 24 onto page 3. Dropping on the tile's own page with no other tile to reorder against should leave its order intact.
- evidence: read
- severity: medium
- size: function
- cause: empty drawn list interpreted as global start
- confidence: sure

## The column width control silently stops working when a column count is set
- where: src/react/stories/Pack.stories.tsx:138 (PackedBoxes)
- scenario: Select Column, set cols to 3, then adjust columnWidth from 100 to 200. Both controls retain their values, but the story silently discards columnWidth as long as cols is nonzero. The controls should make the two sizing modes mutually exclusive so a displayed width setting can take effect.
- evidence: read
- severity: low
- size: design
- cause: independent controls for exclusive sizing modes
- confidence: sure

## The Pocket story clips the dimensions on its small boxes
- where: src/react/stories/Pack.stories.tsx:345 (Pocket)
- scenario: The default boxes include a 20×20 item rendered with the standard pane title. The title uses 10 pixels of horizontal padding on each side inside a box with a 1-pixel border and hidden overflow. The text starts halfway across the tile and clips before the dimensions can be read. The small boxes need a size readout that remains legible.
- evidence: read
- severity: low
- fix: src/react/stories/pack.css
- size: function
- cause: standard pane header reused at thumbnail dimensions
- confidence: sure

## Resizing Main below its controls collapses its drop area
- where: src/react/stories/Playground.stories.tsx:54 (makeStore)
- scenario: Drag the horizontal gutter between Main and Dock upward until Main is about 50 pixels tall. The strip can shrink Main that far because Main has no minimum height. Its fixed-height controls consume more than the whole pane, so its flexed Container shrinks to zero and its panels and drop area become unusable while the controls overflow the pane. Resizing should keep the controls and a usable content area within Main's bounds.
- evidence: read
- severity: medium
- size: function
- cause: resize floor omits fixed-height controls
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

<!-- done: 4 findings, files read: 10 -->
