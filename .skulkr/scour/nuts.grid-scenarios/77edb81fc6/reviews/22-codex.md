## A Pixel icon moved into a vacancy can send the next reorder to the opposite end of the page
- where: src/nuts/grid-scenarios/presets/pixel.ts:55 (iconsReordered)
- scenario: In the full-by-count preset, move app-1 to the picker, then drop app-20 into app-1's vacant top-left cell. Drag app-3 onto the right half of app-19's bottom-row cell. The vacant-cell drop updates placement without changing child order, so the proposal still puts app-20 immediately after the inserted app-3. The reorder uses app-20 as its next anchor and moves app-3 to the top-left instead of after app-19.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: reorder anchor comes from child order after a cell-only move
- confidence: sure

## A Pixel widget resized to one cell participates in icon reordering
- where: src/nuts/grid-scenarios/presets/pixel.ts:41 (isIcon)
- scenario: In android-fragmented, shrink the Clock widget from 4×2 to 1×1 with its span handles. Drag an app onto the widget's right half. Both the hit-test and reorder treat the widget as an icon because its resolved span is 1×1. The drop can shift the widget from its saved cell. The occupied widget cell should refuse the drop and the widget should keep its position during icon reflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cell dimensions substituted for the node's kind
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
