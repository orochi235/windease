## Periodic-table placement displaces an element already displayed in a flowing cell
- where: src/react/stories/Grid.stories.tsx:349 (PeriodicTable)
- scenario: With “Drop onto a cell” unchecked, drag O so it flows into column 1, row 0, the first free cell. Then use Place to send Ne to column 1, row 0. The form treats the cell as empty because O has no explicit placement.cell. Ne reserves the cell and O moves elsewhere, although the form promises to keep the occupant and list the newcomer as unplaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collision check uses requested cells instead of displayed occupancy
- confidence: sure

## Periodic-table Reset leaves the previous placement form armed
- where: src/react/stories/Grid.stories.tsx:399 (PeriodicTable)
- scenario: Select H, enter column 18 and press Place, then press Reset. H returns to the table but the form still targets H at column 18. Pressing Place immediately hides H again instead of submitting the story's initial form values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reset remounts the provider below the form state
- confidence: sure

## Clearing a periodic-table coordinate silently submits zero
- where: src/react/stories/Grid.stories.tsx:395 (PeriodicTable)
- scenario: Select Ne, set column 2, clear the Row field and press Place. The change handler converts the empty string to 0, so the form moves Ne to column 2 of period 1 even though the user deleted the row. The field should allow an empty editing state and block placement until both coordinates are supplied.
- evidence: read
- severity: low
- fix:
- size: function
- cause: immediate numeric conversion of an empty field
- confidence: sure

## Turning off dashboard compaction hides Network after the demonstrated Disk resize
- where: src/react/stories/Grid.stories.tsx:658 (CompactToggle)
- scenario: Leave compaction on and grow Disk downward by one row, as the story instructs. Network moves from row 2 to row 3 on screen. Now turn compaction off as the instructions suggest. Network still requests row 2, which Disk now spans, so Network is omitted by Container and the story gives no indication that it is unplaced. The toggle should keep the panel visible or surface the collision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compaction toggle drops collision resolution while retaining overlapping cell requests
- confidence: sure

## Navigation comparison starts with keyboard focus on the second board
- where: src/react/stories/NavigationPolicy.stories.tsx:50 (makeStore)
- scenario: Open the story and press Tab to enter a board as the instructions say. Each FocusProvider presents its store's preselected Alpha on mount, so the second board takes DOM focus and Tab moves past the comparison. Keyboard users have to reverse direction to reach the built-in board instead of entering it in forward tab order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: both stores seed a selection that their providers present on mount
- confidence: sure

## Locking Charlie can leave the story's lock-refusal example with no locked selection
- where: src/react/stories/MoveNodes.stories.tsx:215 (OneBatchVersusALoop)
- scenario: Uncheck Charlie in either board, then follow the instructions to lock Charlie and press both move buttons. The lock switch resets both trees, but preserves the shared selection without Charlie. Both moves succeed, so neither board demonstrates the promised refusal or the difference in partial application.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lock reset replaces stores while retaining an arbitrary selection
- confidence: sure

## Frozen Headers identifies the scrolling column A as frozen
- where: src/react/stories/Grid.stories.tsx:870 (FrozenHeaders)
- scenario: Follow the story comment and scroll right to see column A hold at the left. A is created at column index 1 and its body cells scroll away. The leftmost frozen column is the row-number gutter at index 0, so the example identifies the wrong column for placement.sticky: 'x'.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story comment confuses the row-number gutter with column A
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 7 findings, files read: 5 -->
