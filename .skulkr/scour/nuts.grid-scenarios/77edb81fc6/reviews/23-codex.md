## A Pixel cell move leaves icon seams mapped to stale child order
- where: src/nuts/grid-scenarios/presets/pixel.ts:134 (pixelPageDropIntent)
- scenario: In the full-by-count preset, move app-1 to the picker and move app-20 into the vacated first cell. Then drag app-3 onto the right half of app-19. The cell move patched app-20's placement without changing childOrder. The reorder interprets the seam after app-19 as the seam before app-20 and deals app-3 into the first cell, instead of putting it after app-19.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: same-parent cell commits bypass the reading-order update
- confidence: sure

## Resizing a Pixel widget to one cell makes icon reorders move it
- where: src/nuts/grid-scenarios/presets/pixel.ts:41 (isIcon)
- scenario: In the full-by-cells preset, shrink At a Glance from 4×1 to 1×1 using its horizontal span handle, then drop it over the right half of app-1. At a Glance still has kind widget. The hit-test accepts an icon seam and the reorder deals At a Glance and app-1 into different slots. An occupied icon cell should refuse the widget, and icon reorders should leave the widget's saved cell alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: icon identity inferred from the current span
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
