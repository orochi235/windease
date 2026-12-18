## Playground can add invisible panels to a full grid
- where: src/react/stories/Playground.stories.tsx:47 (zoneFull)
- scenario: With the two starter Main panels, set maxCols to 2 and maxRows to 1, then click “+ Panel → Main”. The button stays enabled and registers a third panel which the grid reports as unplaced. The new panel cannot be dragged or closed from the canvas, and repeated clicks keep adding unseen panels. The add action should respect this grid capacity just as it respects maxItems.
- evidence: read
- severity: medium
- fix: src/react/stories/Playground.stories.tsx
- size: function
- cause: capacity check only reads maxItems
- confidence: sure

## Pack controls reset the scroll position of the preview
- where: src/react/stories/Pack.stories.tsx:231 (PackedBoxes), src/react/stories/Pack.stories.tsx:414 (Pocket)
- scenario: Set Packed Boxes to width 160 in scroll mode, scroll the preview down to inspect later boxes, then change Rotate or Gap. The scrollable .pack-demo element is recreated under the keyed Provider, sending the reader to the top even when there is still content at the previous position. Pocket does the same when changing its threshold or the number of small boxes in a scrollable layout.
- evidence: read
- severity: low
- fix: src/react/stories/Pack.stories.tsx
- size: function
- cause: store remount also replaces the outer scroll element
- confidence: sure

## Cell Drop keeps saying Page 1 refuses drops after it has a vacancy
- where: src/react/stories/PagedGrid.stories.tsx:129 (CellDrop)
- scenario: Drag a starter card from Page 1 to the inbox, then drag it back to the vacated cell. The drop can succeed while the story still says Page 1 is full and a card dragged onto it is refused. The hint should describe the initial state or reflect the current capacity.
- evidence: read
- severity: low
- fix: src/react/stories/PagedGrid.stories.tsx
- size: line
- cause: static hint describes mutable board state
- confidence: sure

## Cell Drop can commit a held drag against a different page
- where: src/react/stories/PagedGrid.stories.tsx:119 (CellDrop)
- scenario: Hold an inbox card over a cell on the full first page, reach the second page button with the keyboard and activate it while still holding the pointer, then release over an empty cell. The drop is resolved against Page 2 and can move the card despite the last hover having been refused on Page 1. The Pages stories cancel the active drag before switching pages from a page button.
- evidence: read
- severity: low
- fix: src/react/stories/PagedGrid.stories.tsx
- size: function
- cause: page activation leaves an existing pointer drag live
- confidence: likely

## Playground Dock additions can squeeze every tool's controls out of reach
- where: src/react/stories/Playground.stories.tsx:297 (Playground)
- scenario: Resize the left column to its 230px minimum, then click “+ Tool → Dock” until the Dock holds eight tools. Each pane gets about 22px after padding and gaps. The tool name and the pin and close buttons share a clipped title row, so the user can keep adding tools after losing pointer access to the buttons that would remove them.
- evidence: read
- severity: medium
- fix: src/react/stories/Playground.stories.tsx
- size: function
- cause: unrestricted additions to a compressing strip with no pane width floor
- confidence: sure

## Flowed page shortcuts can lose their keyboard scope when a tile disappears
- where: src/react/stories/Pages.stories.tsx:60 (PageBar)
- scenario: Click a placed tile and press Page Down while its focusable wrapper has focus. The shortcut changes the page and the old wrapper is withheld, but the handler leaves focus on that wrapper. In the Flowed story there is no FocusProvider to recover it. A subsequent Page Up can go to the document body, outside the story's key listener. Focus needs a surviving target in the story when a page switch withholds the current one.
- evidence: read
- severity: medium
- fix: src/react/stories/Pages.stories.tsx
- size: function
- cause: page shortcut changes layout without recovering focus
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
<!-- done: 6 findings, files read: 10 -->
