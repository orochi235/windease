## Running the loop twice changes the input order for the comparison
- where: src/react/stories/MoveNodes.stories.tsx:147 (Board.run)
- scenario: Press each move button once with the default selection, then press each again. The loop reads its next input from Dock's reversed order and reverses it back to Alpha, Bravo, Charlie. The batch reads its unchanged Dock order and keeps it. Both readouts now match, defeating the comparison described below the boards. Run each comparison from equivalent source state, or constrain the controls to the initial transfer.
- evidence: read
- severity: low
- fix: src/react/stories/MoveNodes.stories.tsx
- size: function
- cause: selection order comes from each board's mutated tree
- confidence: sure

## The periodic table keeps reporting an occupied cell after a drag frees it
- where: src/react/stories/Grid.stories.tsx:338 (PeriodicTable)
- scenario: Drag Oxygen into flow, then submit a request to place Hydrogen in Oxygen's first free cell at column 1, row 0. The occupied-cell notice appears. Enable cell drops and drag Oxygen to an empty cell elsewhere. The notice still says the original cell contains a flowing element even though the drag freed it. Clear or refresh the notice when the layout changes.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: function
- cause: occupancy notice only updates on form submission or reset
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 2 findings, files read: 6 -->
