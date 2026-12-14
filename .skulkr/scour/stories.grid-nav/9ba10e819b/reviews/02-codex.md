## The Min row height readout can exceed the floor the layout uses
- where: src/react/stories/Justified.stories.tsx:126 (Photos)
- scenario: Leave Row height at 160 and set Min row height to 300 → the story reports 300 as the minimum, but the justified strategy clamps it to 160. The control should report the applied floor or limit the selection to it.
- evidence: read
- severity: low
- size: line
- cause: readout uses the requested value before the strategy clamp
- confidence: sure

## The lock walkthrough starts after the panes have already left the source
- where: src/react/stories/MoveNodes.stories.tsx:262 (OneBatchVersusALoop)
- scenario: Follow the prose in order by pressing both Move buttons, then locking Charlie and pressing both again → Alpha and Bravo are already in Dock in both trees. The loop can reorder those children before it throws, but the promised partial transfer out of src cannot be observed. The second experiment needs a fresh pair of trees.
- evidence: read
- severity: medium
- size: function
- cause: walkthrough reuses state mutated by the first experiment
- confidence: sure

## Periodic Table clips its unplaced readout
- where: src/react/stories/Grid.stories.tsx:385 (PeriodicTable)
- scenario: Submit Neon at column 17, row 0, which Helium already occupies → Neon disappears, and the only explanation sits below the grid at `top: 100%` plus an 8px margin. The zone clips overflow, so the user cannot see the readout. Render it outside the clipping box or make the box allow the overlay to extend below it.
- evidence: read
- severity: medium
- size: line
- cause: out-of-box overlay inside an overflow-hidden zone
- confidence: sure

## Periodic Table Reset leaves cell-drop checked with cell-drop behavior off
- where: src/react/stories/Grid.stories.tsx:367 (PeriodicTable)
- scenario: Check Drop onto a cell, press Reset, then drag Oxygen over an empty cell in period 2 → the checkbox still appears checked, but the new store has no `drop.cell` and the element flows into the first available slot. The control and the behavior should agree after reset.
- evidence: read
- severity: medium
- size: line
- cause: reset replaces the store without resetting the separate checkbox state
- confidence: sure

## Periodic Table accepts rows that collapse every tile to zero height
- where: src/react/stories/Grid.stories.tsx:359 (PeriodicTable)
- scenario: Use the form to place Neon in row 40 → with no row cap, that cell extends the tiling to 41 rows. The fixed 150px viewport has 134px after padding, while the gaps alone need 160px, so squeeze mode gives all cells zero height and the table becomes unusable until the form is used again. The story should reject out-of-range rows or accommodate the resulting height.
- evidence: read
- severity: medium
- size: line
- cause: uncapped explicit rows in a fixed-height squeeze grid
- confidence: sure

## Changing Dock alignment discards completed icon moves
- where: src/react/stories/Grid.stories.tsx:467 (Dock)
- scenario: Drag Mail from the library onto the dock, then change Justify to Start → Mail returns to the library and the four seeded icons are laid out instead of spacing the current five. Changing the library Align control likewise resets both grids.
- evidence: read
- severity: medium
- size: function
- cause: layout controls recreate the store and reseed icon membership and order
- confidence: sure

## Changing Fitted Grid tile count resets orientation
- where: src/react/stories/Grid.stories.tsx:745 (FittedGrid)
- scenario: Choose Wide, then move the tile-count slider from 10 to 11 → the select and layout both revert to Fit. The tile-count control should let the user see how Wide reacts to another count without resetting their orientation choice.
- evidence: read
- severity: low
- size: function
- cause: count changes recreate the store with a hard-coded orientation
- confidence: sure

## The loop comparison depends on checkbox toggle order
- where: src/react/stories/MoveNodes.stories.tsx:146 (Board)
- scenario: Uncheck Alpha and check it again, leaving exactly the original three boxes checked, then press both Move buttons on fresh boards → the loop lands `alpha charlie bravo` while the batch lands `alpha bravo charlie`. The walkthrough predicts the reverse of the source order for the loop, but its iteration order now depends on selection history that neither board shows.
- evidence: read
- severity: medium
- size: function
- cause: loop iterates Set insertion order instead of board order
- confidence: sure

## Photos describes a soft row-height preference as a guaranteed floor
- where: src/react/stories/Justified.stories.tsx:65 (Photos)
- scenario: Set Width to 240 and Min row height to 100 → the seeded aspect-6 photo can be at most 40px tall even on a row by itself. The story says the floor stops rows from shrinking below it, while the strategy minimizes violations and still lays out that photo below the floor. The description should state that the strategy can fall below the preferred minimum.
- evidence: read
- severity: low
- size: line
- cause: story description treats a row-breaking preference as a hard bound
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx
<!-- done: 9 findings, files read: 5 -->
