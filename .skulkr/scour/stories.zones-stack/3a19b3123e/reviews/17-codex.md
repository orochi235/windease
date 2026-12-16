## The column-limit notice overlaps the placement readout
- where: src/react/stories/Pack.stories.tsx:231 (PackedBoxes)
- scenario: Select Column, Count, width 160, gap 8, column count 30 and Unplaced overflow. The limit notice follows the fixed-height viewport in normal flow, while the placement readout is absolutely positioned at the viewport bottom. Both put text at the same left edge in the band immediately below the viewport, so the two lines overprint instead of remaining legible.
- evidence: read
- severity: low
- fix: src/react/stories/pack.css
- size: function
- cause: absolute readout occupies the status paragraph's space
- confidence: sure

## Adding a tile leaves focus outside the advertised paging shortcuts
- where: src/react/stories/Pages.stories.tsx:268 (Flowed)
- scenario: Tab to Add a tile, activate it until a new page is available, then press Page Down. Focus remains on the button, which is a sibling of the section that receives PageBar's key listener. The page stays put and the browser handles Page Down. A user following the story's instructions has to move focus back to the board first.
- evidence: read
- severity: low
- fix: src/react/stories/Pages.stories.tsx
- size: function
- cause: add button is outside the shortcut scope
- confidence: sure

## Flowed tile names describe their positions instead of the numbers drawn on them
- where: src/react/stories/Pages.stories.tsx:223 (addTile)
- scenario: Drag tile 23 onto the first tile of page 2, as in the story's cross-page reorder test. Its face still says 23, but Container gives its group an aria-label from the fallback sibling index, such as “tile 13” when 12 items fit on page 1. Assistive technology should identify the same tile number that the story displays before and after a reorder.
- evidence: read
- severity: low
- fix: src/react/stories/Pages.stories.tsx
- size: line
- cause: numbered tile has no meta.title
- confidence: sure

## The horizontal Playground gutter can squeeze the Main or Sidebar controls out of use
- where: src/react/stories/Playground.stories.tsx:81 (makeStore)
- scenario: Drag the divider between the left group and Sidebar nearly all the way to either end, or press Home or End on its separator. Neither pane has a positive horizontal sizing floor. The seam legally shrinks one pane to a width narrower than its controls, so the labels and inputs spill out of their pane or are clipped at the canvas edge and the pane loses its usable drop area. The vertical split already keeps room for its controls through explicit size floors.
- evidence: read
- severity: medium
- fix: src/react/stories/Playground.stories.tsx
- size: line
- cause: missing horizontal floors for control-bearing panes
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
