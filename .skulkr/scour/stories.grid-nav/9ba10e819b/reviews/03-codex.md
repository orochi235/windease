## The second Move Nodes walkthrough starts from the first run's mutated boards
- where: src/react/stories/MoveNodes.stories.tsx:262 (OneBatchVersusALoop)
- scenario: Follow the default walkthrough by pressing both buttons while unlocked, then lock Charlie and press both again. Alpha and Bravo are already in Dock on both boards, and the first run has dissolved Src. The locked run cannot demonstrate the stated difference of two panes leaving Src on the loop board and none leaving Src on the batch board. It needs a fresh seed for the second experiment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the walkthrough reuses mutated stores
- confidence: sure

## The Justified minimum-height readout can report a floor the strategy does not use
- where: src/react/stories/Justified.stories.tsx:126 (Photos)
- scenario: Set Min row height to 200 with Row height at 160, or lower Row height below an existing minimum. The readout says 200, while the layout caps the effective floor at the target height, 160 in the first case. The control needs to expose that cap or report the effective value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readout displays the raw request instead of the effective floor
- confidence: sure

## Reset leaves Drop onto a cell checked while restoring flow drops
- where: src/react/stories/Grid.stories.tsx:367 (PeriodicTable)
- scenario: Check Drop onto a cell, click Reset, then drag Oxygen to a free cell. Reset builds a store whose grid omits drop.cell while the checkbox stays checked. The drop clears Oxygen's cell and it flows into the first vacant slot instead of taking the indicated cell under the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop mode is duplicated in React state and the replaced store
- confidence: sure

## The periodic table clips its own Unplaced status
- where: src/react/stories/Grid.stories.tsx:386 (PeriodicTable)
- scenario: Place Neon at column 17, row 0 so it collides with Helium. Neon disappears and the overlay contains its name, but the overlay is positioned below the Container and clipped by the Container's windease-zone class. The story needs to show the list so the user can see where Neon went.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: an outside status is rendered inside an overflow-hidden box
- confidence: sure

## The periodic table can unplace the existing occupant instead of the moved element
- where: src/react/stories/Grid.stories.tsx:329 (PeriodicTable)
- scenario: Select Hydrogen and place it at column 17, row 0, where Helium already sits. The story says the moved element goes to the unplaced list on a collision. Hydrogen is earlier in child order, so it reserves the shared cell first and Helium goes unplaced. The documented Neon-to-Helium example happens to work because Neon is later.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editing a cell keeps child order, which determines collision priority
- confidence: sure

## Changing Dock spacing discards completed icon moves
- where: src/react/stories/Grid.stories.tsx:467 (Dock)
- scenario: Drag Mail into Dock and switch justify from evenly to start to see the same arrangement with different spacing. Mail silently returns to the library and Dock goes back to four icons. The spacing control should relayout the current membership and order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both spacing controls rebuild the seeded store
- confidence: sure

## Changing the fitted grid tile count resets the selected orientation
- where: src/react/stories/Grid.stories.tsx:719 (FittedGrid)
- scenario: Choose wide and raise the tile count from 10 to 11. The dropdown and layout snap back to fit even though only the count control changed. This prevents varying the count while keeping the mode being compared.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rebuilding the store for a count change hardcodes fit
- confidence: sure

## The Justified story promises a hard floor that panoramas can cross
- where: src/react/stories/Justified.stories.tsx:64 (Photos)
- scenario: Set Width to 240 and leave Row height at 160 with the default 80px minimum. The 6:1 panorama can fit within the width only at 40px or less, and the strategy places it below the floor. The story should describe minimum height as a preference when no row break can satisfy it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the description treats the row-break preference as a guaranteed minimum
- confidence: sure

## The Justified story omits when the last row fills with Justify last row unchecked
- where: src/react/stories/Justified.stories.tsx:63 (Photos)
- scenario: Set Width to 240 and Row height to 320 with Justify last row unchecked. The final photo alone would be about 570px wide at the target height. The strategy scales the last row to fill anyway, despite the story saying the last row is the exception.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the description omits the last-row fit condition
- confidence: sure

## The custom navigation policy follows the original order after a keyboard reorder
- where: src/react/stories/NavigationPolicy.stories.tsx:64 (wrapAround)
- scenario: Focus Alpha on the custom board and press Shift+Right to swap it with Bravo. The same FocusProvider enables keyboard moves, so the visible order becomes Bravo, Alpha, Charlie, Delta. Press Right from Alpha again. The custom policy focuses Bravo, now to Alpha's left, because it still reads the seed order. It should use the current sibling order and select Charlie.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the policy reads a fixed seed order after child order changes
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 10 findings, files read: 5 -->
