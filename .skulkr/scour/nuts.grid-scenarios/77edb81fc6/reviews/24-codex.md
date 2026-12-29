## Pixel icon reorders can land at the opposite end after a vacant-cell move
- where: src/nuts/grid-scenarios/presets/pixel.ts:53 (iconsReordered)
- scenario: In android-full-by-count, move app-1 to the picker and move app-20 into the vacated top-left cell. Drop app-3 on the right half of app-20. The same-page cell drop updated app-20's cell but left it last in childOrder. The subsequent insert therefore proposes app-3 at the end, and the callback deals it into the last occupied icon slot in the bottom row instead of immediately after the top-left slot.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticGrid.stories.tsx, src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: visual reading order and controlled insertion order diverge after a cell drop
- confidence: sure

## Pixel treats widgets resized to one cell as app icons
- where: src/nuts/grid-scenarios/presets/pixel.ts:41 (isIcon)
- scenario: In android-fragmented, shrink the Clock widget to one column and one row using its resize handles. Drag it over the left half of the first app icon. The hit-test offers an insert and the commit deals the widget into the first app's slot. Occupied-cell drops should refuse widgets and leave them in place while apps reorder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: app identity inferred from the current span
- confidence: sure

## Files read
src/nuts/grid-scenarios/index.ts
src/nuts/grid-scenarios/pathological.ts
src/nuts/grid-scenarios/presets/excel.ts
src/nuts/grid-scenarios/presets/grafana.ts
src/nuts/grid-scenarios/presets/index.ts
src/nuts/grid-scenarios/presets/ios.ts
src/nuts/grid-scenarios/presets/keyboard.ts
src/nuts/grid-scenarios/presets/launchpad.ts
src/nuts/grid-scenarios/presets/nodes.ts
src/nuts/grid-scenarios/presets/periodic-table.ts
src/nuts/grid-scenarios/presets/pixel.ts
src/nuts/grid-scenarios/presets/windows.ts

<!-- done: 2 findings, files read: 12 -->
