## The occupied-cell warning persists after the form points to an empty cell
- where: src/react/stories/Grid.stories.tsx:376 (PeriodicTable)
- scenario: Drag Oxygen in ordinary flow mode, then submit Hydrogen for Oxygen's new cell at column 1, row 0. Change the column to 2, which is empty. The warning still says "That cell contains a flowing element" and gives no coordinates to identify the previous request.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: function
- cause: input edits leave the previous placement warning active
- confidence: sure

## Changing tile count rebuilds the fitted grid with the wrong orientation
- where: src/react/stories/Grid.stories.tsx:825 (FittedGrid)
- scenario: Select Wide at the default 300×450 viewport and change the count from 10 to 11. The new provider initially mounts a store configured for Fit while the caption and selector already say Wide. The passive effect then changes the orientation and lays out the grid again. The replacement store can start with the selected orientation.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: function
- cause: replacement store hardcodes the initial orientation
- confidence: sure

## The frozen spreadsheet has no keyboard entry point for scrolling
- where: src/react/stories/Grid.stories.tsx:947 (FrozenHeaders)
- scenario: On a browser that does not automatically make overflow boxes focusable, tab through the frozen spreadsheet story. The scroll box is skipped and its headings and cells have no focusable descendants, so a keyboard user cannot target the sheet to scroll to the remaining rows and columns.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: line
- cause: scroller has no tab stop
- confidence: sure

## Selecting only Echo consumes both move comparisons without moving a pane
- where: src/react/stories/MoveNodes.stories.tsx:157 (Board)
- scenario: Deselect Alpha, Bravo, and Charlie, then select Echo, which is already first in Dock. Either move button accepts the selection, runs a move to Echo's existing slot, and calls onMoved. The first no-op locks the selection on both boards and the second disables the remaining move button. The action should require a selection that can change Dock's order.
- evidence: read
- severity: low
- fix: src/react/stories/MoveNodes.stories.tsx
- size: function
- cause: action availability and success track selected IDs without checking for an effective move
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx

<!-- done: 4 findings, files read: 9 -->
