## The periodic-table instructions promise an unplaced result for an out-of-range row the form refuses
- where: src/react/stories/Grid.stories.tsx:303 (PeriodicTable)
- scenario: Select Neon, leave column at 17, enter row 3 and press Place. The instructions say an out-of-range cell sends the element to Unplaced. The row input caps the value at 2, so native validation prevents submission and Neon stays put. An out-of-range column does reach the handler and unplaces the element. The instructions should distinguish the two outcomes.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: line
- cause: instructions generalize the column behavior to both coordinates
- confidence: sure

## The periodic-table rejection remains visible after the user corrects the cell
- where: src/react/stories/Grid.stories.tsx:335 (PeriodicTable)
- scenario: Ordinary-drag Oxygen into flow, where it occupies column 1, row 0. Try placing Hydrogen there and get the flowing-element warning. Edit the column to 2, an empty cell. The live status still says that the selected cell contains a flowing element. It should clear when the input changes, or identify the rejected coordinates so the warning remains accurate.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: function
- cause: rejection status has no binding to the attempted coordinates
- confidence: sure

## Replaying the loop comparison moves the already-landed run again and reverses its result
- where: src/react/stories/MoveNodes.stories.tsx:146 (Board.run)
- scenario: With the default selection, press the loop button twice. The first press lands Charlie, Bravo, Alpha in Dock as described. The next press rebuilds the run from Dock's current order and reorders each of those same panes to index 0, leaving Alpha, Bravo, Charlie. The batch board keeps its original landed order on repeat. The demo should make the move a single run from a resettable starting state, or explain that the controls also reorder selected panes already in Dock.
- evidence: read
- severity: low
- fix: src/react/stories/MoveNodes.stories.tsx
- size: function
- cause: live selection includes panes already landed in the destination
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 3 findings, files read: 6 -->
