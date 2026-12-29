## The periodic table reports an occupied cell after the form points to an empty one
- where: src/react/stories/Grid.stories.tsx:437 (PeriodicTable)
- scenario: Drag Oxygen with cell drop off so it flows into column 1, row 0. Submit Hydrogen to that cell, then edit the column to 2 without submitting. The message still says the selected cell contains a flowing element. It should clear when the user changes the request to the empty cell.
- evidence: read
- severity: low
- size: function
- cause: refusal notice survives edits to the request
- confidence: sure

## Changing the tile count recreates a fitted grid with the wrong orientation
- where: src/react/stories/Grid.stories.tsx:825 (FittedGrid)
- scenario: Select wide, leave the viewport at its default narrow shape, then change the tile count. The new keyed Container starts with fit in its store while the picker and tiling readout still show wide. The effect at line 846 corrects the store after render, allowing an intermediate layout that disagrees with the picker. The new grid should start with the selected orientation.
- evidence: read
- severity: low
- size: function
- cause: replacement store hardcodes the initial orientation
- confidence: sure

## A pane added by the Split Row story cannot itself be split
- where: src/react/stories/PagedGrid.stories.tsx:254 (SplitRow)
- scenario: Click Split left. The new-1 pane appears between left and right, but it has no Split control or alternative split action. The story invites the user to split a pane, and the same action should be available on the panes it creates.
- evidence: read
- severity: low
- size: function
- cause: generated panels use noninteractive chrome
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

<!-- done: 3 findings, files read: 9 -->
