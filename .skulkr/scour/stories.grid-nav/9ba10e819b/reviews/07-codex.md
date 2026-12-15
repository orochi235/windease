## The periodic table loses its third row as a drop target when that row empties
- where: src/react/stories/Grid.stories.tsx:268 (TABLE_CONFIG)
- scenario: Use Place to move Na through Ar into open cells in periods 1 and 2. The grid then lays out two taller rows across the same viewport. Enable Drop onto a cell and try to drag an element back into period 3. There is no third row to drop into, although the form still accepts row 2 and the story represents three periods.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed columns with rows inferred from occupied cells
- confidence: sure

## Zero padding clips the outer edges of the Grid story's panels
- where: src/react/stories/Grid.stories.tsx:80 (Grid)
- scenario: Set Padding to 0 and keep the default four panels. The grid places the last column and row flush with the 480 × 360 layout viewport. The bordered, border-box zone has only 478 × 358 pixels inside its border and hides overflow, clipping the right and bottom panel edges.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the layout viewport includes the wrapper border
- confidence: sure

## Moving all panes out of the right group strands the keyboard demo
- where: src/react/stories/KeyboardMove.stories.tsx:90 (MoveWithShiftArrow)
- scenario: Move Delta left with Shift+Left, then focus Echo and move it left too. The right group stays visible but has no focusable leaf. From the left, Shift+Right can no longer resolve a destination, so the story offers no way to move a pane back into the right group without reloading.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the keyboard-only story can empty its destination group and has no reset
- confidence: sure

## Repeating the move comparison reverses the original result
- where: src/react/stories/MoveNodes.stories.tsx:147 (Board.run)
- scenario: With the default selection, press both move buttons, then press both again. The loop reads Charlie, Bravo, Alpha from its Dock on the second run and inserts them one at a time at index 0, producing Alpha, Bravo, Charlie. The batch still shows Alpha, Bravo, Charlie. The comparison now feeds the two methods different orders and loses the advertised visible contrast even though the selection and controls look unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: move candidates include selected nodes already in the destination
- confidence: sure

## The navigation policy instructions omit the usable geometry requirement
- where: src/react/stories/NavigationPolicy.stories.tsx:145 (WrappingAtTheEnds)
- scenario: Follow the story's policy instructions in a strip with a visible focusable pane collapsed to zero width, and return that pane's ID. The resolver rejects it and falls back because its rectangle is too small, even though it meets the conditions stated in the story.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete description of policy result validation
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 5 findings, files read: 5 -->
