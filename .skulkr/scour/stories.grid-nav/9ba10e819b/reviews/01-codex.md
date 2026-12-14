## The lock comparison reuses boards that have already moved the selection
- where: src/react/stories/MoveNodes.stories.tsx:262 (OneBatchVersusALoop)
- scenario: Follow the prose by pressing both move buttons, then locking Charlie and pressing both again. The first run moves Alpha, Bravo and Charlie into Dock and auto-unsplits Src. On the second run Alpha and Bravo are already in Dock, so the loop only reorders them before throwing. The story promises to demonstrate two panes being relocated from the source before the throw, but offers no reset between the two experiments.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: both experiments reuse the mutated store pair
- confidence: sure

## Reset leaves cell-drop checked while turning the behavior off
- where: src/react/stories/Grid.stories.tsx:308 (PeriodicTable)
- scenario: Check Drop onto a cell, click Reset, then drag Oxygen into an empty cell later in period 2. The checkbox stays checked but the new store has no drop.cell setting, so Oxygen flows into the first available cell instead of staying under the pointer.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: reset replaces the store while retaining separate checkbox state
- confidence: sure

## The periodic table clips its unplaced readout
- where: src/react/stories/Grid.stories.tsx:385 (PeriodicTable)
- scenario: Submit the form with its default Neon, column 17, row 0. Helium already occupies that cell, so Neon disappears. The overlay contains “Unplaced: ne,” but styles position it at top: 100% plus an 8px margin inside the overflow-hidden windease-zone, where the reader cannot see it.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: status rendered outside a clipping container's visible bounds
- confidence: sure

## A distant period entered in the form can collapse every tile
- where: src/react/stories/Grid.stories.tsx:359 (PeriodicTable)
- scenario: Enter row 34 for Neon and click Place, as can happen when typing 34 instead of 3. The uncapped grid now reserves 35 rows. The 34 four-pixel gaps alone use 136px, exceeding the 134px inner height, so every row is assigned zero height. The element is still classified as placed. An invalid period should be rejected or reported as unplaced without collapsing the existing table.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: uncapped explicit rows in a fixed-height squeezing grid
- confidence: sure

## Dock alignment controls undo icon moves
- where: src/react/stories/Grid.stories.tsx:467 (Dock)
- scenario: Drag Mail into the dock, then select a different justify or align setting to see the new arrangement. Changing either setting builds a new store from the seed data, moving Mail back to the library and discarding any reordering. The setting should reposition the current icons.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: presentation options recreate the store that owns icon membership and order
- confidence: sure

## Changing the fitted grid's count silently switches its orientation
- where: src/react/stories/Grid.stories.tsx:726 (FittedGrid)
- scenario: Choose wide or tall, then change tileCount in the story controls. The new store forces fit, and the dropdown and caption switch back with it. Changing the count should recalculate the tiling using the selected orientation.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: orientation lives only in a store recreated on count changes
- confidence: sure

## The minimum row-height readout can exceed the minimum applied to the layout
- where: src/react/stories/Justified.stories.tsx:126 (Photos)
- scenario: Set Row height to 80 and Min row height to 240. The slider and output show a minimum of 240px, while justifiedStrategy clamps the minimum to the 80px target. Raising the minimum above the target therefore has no further effect despite the readout appearing to confirm each change.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: story displays the raw slider value while the strategy clamps it
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 7 findings, files read: 5 -->
