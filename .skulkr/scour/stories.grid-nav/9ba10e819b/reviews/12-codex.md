## Content-sized grid keeps its initial cards when the tile count changes
- where: src/react/stories/Grid.stories.tsx:211 (ContentSizedGrid)
- scenario: Open the default five-card story and move Tile Count to zero. The caption and viewport collapse to zero using the new count, but the mounted Provider still supplies the original five-card store. Increasing the count to ten likewise computes the height for ten while laying out only the original five.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: replacement store passed to an already-mounted Provider
- confidence: sure

## Periodic table blocks out-of-range rows before it can demonstrate unplaced cells
- where: src/react/stories/Grid.stories.tsx:382 (PeriodicTable)
- scenario: Select Neon, leave its column at 17, enter row 3 and press Place. Native form validation blocks submission and Neon remains in row 1. The story promises that a form placement outside the table sends the selected element to Unplaced, and allows the equivalent out-of-range column to reach the grid.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: input maximum conflicts with the demonstrated grid rejection
- confidence: sure

## Files read
src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 2 findings, files read: 6 -->
