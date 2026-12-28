## Flowed tile reordering loses the pointer's column in the gap above a row
- where: src/react/stories/Pages.stories.tsx:272 (beforeTileUnder)
- scenario: Drag a tile from another row over the last tile of the second row, then move the pointer a pixel above that row into the 8 px gap without changing its x coordinate. The insertion marker jumps back several positions to the first slot of the second row because the resolver discards the column for the entire gap. A row-aware resolver should preserve the corresponding column when targeting that row through adjacent spacing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: column tested only inside tile height
- confidence: sure

## The desktop switcher extends beyond the phone viewport
- where: src/react/stories/Pages.stories.tsx:194 (Desktops)
- scenario: Open Desktops in a 360 px viewport. The story uses the fixed 760 px desktop row and reserves 200 px for the inbox, so the third and fourth page buttons are outside the initial viewport. The responsive class provided by the same stylesheet is unused here. The inbox, desktop and switcher need to fit within the story's available width for the advertised click and drag interactions to be reachable together.
- evidence: read
- severity: low
- fix: src/react/stories/pages.css
- size: design
- cause: fixed-width story layout
- confidence: sure

## The parallel-zones hint advertises vertical shortcuts as cross-zone moves
- where: src/react/stories/ParallelZonesDnd.stories.tsx:133 (DragBetween)
- scenario: Focus Alpha and follow the hint using Shift+Down. The move follows the vertical column and can reorder Alpha with Bravo in the left zone. The adjacent destination zone is to the right and the shortcut to send Alpha there is Shift+Right.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shortcut hint omits direction constraint
- confidence: sure

## Files read
src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx
<!-- done: 3 findings, files read: 7 -->
