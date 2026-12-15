## Periodic Table's Place form takes a cell that a flowed element already occupies
- where: src/react/stories/Grid.stories.tsx:349 (PeriodicTable)
- scenario: With cell dropping off, drag Oxygen into the table so it loses its explicit cell and flows into column 1, row 0. Then submit Place for Hydrogen at column 1, row 0. The form only checks stored cell assignments, so Hydrogen claims the slot and Oxygen flows elsewhere. The story promises the existing occupant keeps the cell and the newcomer becomes unplaced.
- evidence: read
- severity: low
- fix:
- size: function
- cause: occupancy check reads assignments instead of placements
- confidence: sure

## Turning off dashboard compaction after a resize makes Network disappear
- where: src/react/stories/Grid.stories.tsx:658 (CompactToggle)
- scenario: With compaction on, grow Disk down one 38px row. Network moves down and stays visible. Untick compaction as the story suggests. Disk keeps its new three-row span, while Network's stored row is still 2 in the same columns. Grid rejects Network's colliding reservation, and the story silently drops it instead of displaying Network at its stated row for the comparison.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compaction toggle preserves spans that overlap stored cells
- confidence: sure

## Reset leaves the previous Periodic Table form values ready to reapply
- where: src/react/stories/Grid.stories.tsx:399 (PeriodicTable)
- scenario: Select H, enter column 18 and row 0, and click Place to unplace it. Reset restores H on the board, but the form still shows H at column 18. Clicking Place immediately unplaces H again. The reset should restore the initial form values along with the initial table and drop toggle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: form state lives above the reset key
- confidence: sure

## Frozen Headers names column A as sticky even though it scrolls away
- where: src/react/stories/Grid.stories.tsx:869 (FrozenHeaders)
- scenario: Scroll the sheet horizontally. The numbered gutter at column index 0 stays in place, while the A heading at index 1 moves left with the data columns. The example's description says column A receives sticky x, which gives readers the wrong freeze boundary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: example description conflates the gutter and the first data column
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 4 findings, files read: 5 -->
