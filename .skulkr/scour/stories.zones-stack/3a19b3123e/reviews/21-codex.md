## Playground's Add button bypasses the grid's row-and-column capacity
- where: src/react/stories/Playground.stories.tsx:47 (zoneFull)
- scenario: Leave Main's initial cols at 2 and enter 1 in maxRows. The two seeded panels fill the 2×1 grid and it refuses a third panel dragged in from Sidebar. The Add Panel button stays enabled and registers a third visible node, which the grid leaves unplaced. The addition should be refused at the same capacity, so the toolbar cannot create a panel that can only be seen in the snapshot or after changing the grid limits.
- evidence: read
- severity: medium
- size: function
- cause: fullness check reads only maxItems
- confidence: sure

## Playground accepts column counts that make Main's panels zero pixels wide
- where: src/react/stories/Playground.stories.tsx:379 (ZoneControls)
- scenario: Open Playground in a 460px-wide preview and enter 40 for Main's cols. The canvas can sit at its 406px minimum, where Main has about 230px. The 39 gaps alone require 312px before padding, so the grid clamps each cell's width to zero. Both seeded panels lose their usable drag and action surfaces. The control should reject counts that leave no room for the columns, or configure a usable overflow layout.
- evidence: read
- severity: low
- size: function
- cause: explicit column count is checked without considering the available width or configured gaps
- confidence: sure

## Files read
src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx
src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx
<!-- done: 2 findings, files read: 10 -->
