## Changing the content-sized grid controls leaves the original tiles and column limit in place
- where: src/react/stories/Grid.stories.tsx:211 (ContentSizedGrid)
- scenario: Start with five tiles at 560px and lower the tile count to two. The caption and viewport use the new count, while the mounted Provider still supplies the original five-card store. Narrowing the width can likewise change the caption's column limit without changing the limit used by the rendered grid.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: replacement store passed to a Provider that captures its initial store
- confidence: sure

## The periodic table keeps reporting an occupied cell after a drag empties it
- where: src/react/stories/Grid.stories.tsx:339 (PeriodicTable)
- scenario: With cell-drop mode off, drag Oxygen within the table so it flows into column 1, row 0. Submit Hydrogen for that cell to get the flowing-element warning. Enable cell-drop mode and drag Oxygen to an empty cell in period 2. Column 1, row 0 is now free, but the live status still says it contains a flowing element and tells the user to choose another cell.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: placement feedback persists across drag commits that change occupancy
- confidence: sure

## The batch-move explanation overstates which insertions a destination pin can relocate
- where: src/react/stories/MoveNodes.stories.tsx:260 (OneBatchVersusALoop)
- scenario: Follow the prose's suggested variation with Echo pinned at slot 0 and insert Alpha, Bravo and Charlie using requested indexes 0, 1 and 2. Only the first request is relocated, from 0 to 1. The latter two indexes are free of pins and used as requested. The prose says the pin relocates every insert, obscuring the real failure of incrementing a requested index after an earlier insert was displaced.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: explanation confuses a displaced insertion with every following insertion
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 3 findings, files read: 6 -->
