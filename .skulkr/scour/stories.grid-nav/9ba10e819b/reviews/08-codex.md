## The justified gallery cannot demonstrate a zero minimum row height
- where: src/react/stories/Justified.stories.tsx:129 (Photos)
- scenario: Drag Min row height down to 0 to disable the floor. The handler deletes the config key, so the strategy instead applies half of the target height (80px at the initial setting). The strategy exposes zero as an explicit floor-free setting, which the story's control never sends.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: zero doubles as the unset value
- confidence: sure

## The periodic table loses a period as a drop destination when its last element leaves
- where: src/react/stories/Grid.stories.tsx:268 (TABLE_CONFIG)
- scenario: Use the form to move the eight period-3 elements into free columns in row 0 or 1. The grid sizes itself to two rows, using the entire table height for those rows. With “Drop onto a cell” checked, the pointer can no longer target row 2 to put an element back, even though the form still accepts that row. A three-period table should retain its empty period as a drop destination.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: table height is fixed but its row count follows the occupied cells
- confidence: sure

## A rejected periodic-table placement permanently changes the other element's placement
- where: src/react/stories/Grid.stories.tsx:362 (PeriodicTable form submission)
- scenario: With cell drops off, drag Oxygen so it flows into column 1, row 0. Use the form to put Hydrogen at that occupied cell, then put Hydrogen in a different free cell. Oxygen stays fixed at column 1 even though column 0, row 0 is now free. The form's collision path converted Oxygen into an explicitly placed element, so its flow behavior never comes back after the conflict is resolved.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: protecting a flowed occupant writes a permanent cell reservation
- confidence: sure

## The periodic table silently switches to flow when a cell drop hits an occupied cell
- where: src/react/stories/Grid.stories.tsx:316 (CellDropToggle)
- scenario: Check “Drop onto a cell” and drop Oxygen on Neon. The cell lookup refuses Neon's occupied cell, but the same-parent drop falls back to index insertion and clears Oxygen's explicit cell. Oxygen lands in the first free cell in period 1. With the toggle on, the attempted cell placement should be refused and Oxygen should keep its original position.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/react/Container.tsx
- size: function
- cause: cell mode permits same-parent index fallback when no valid cell is under the pointer
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx

<!-- done: 4 findings, files read: 5 -->
