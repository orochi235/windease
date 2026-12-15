## Grafana panel drags cannot select a new cell on the initial dashboard
- where: src/nuts/grid-scenarios/presets/grafana.ts:46 (GRAFANA_PRESETS)
- scenario: Drag CPU Busy by its title onto another column on the initial dashboard. The headers and panels cover all 24 columns in every rendered row, including the clamped imported panel at the bottom. The cell picker excludes occupied cells and falls back to an order index. Reordering clears the panel's explicit cell, so it flows into the hole it left instead of keeping the drop column and pushing panels below it as the preset describes.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: collision-displacing layout paired with a vacant-cell-only drop picker
- confidence: sure

## Grafana row headers display an inert collapse chevron
- where: src/nuts/grid-scenarios/presets/grafana.ts:19 (GRAFANA_CSS)
- scenario: Click the chevron beside Quick CPU / Mem / Disk. The header and its panels are sibling tiles, and the chevron is generated content on the drag handle. Clicking leaves all panels visible even though the header shows a collapse control and the description says its group collapses.
- evidence: read
- severity: low
- size: line
- cause: simulated control without a collapse action
- confidence: sure

## Launchpad renders smaller icons than the preset specifies
- where: src/nuts/grid-scenarios/presets/launchpad.ts:77 (LAUNCHPAD_CSS)
- scenario: Open Launchpad Full at 1440×900. The 112×124 page cells reserve space for the documented 96px icon and label, but the icon pseudo-element is sized to 80×80px. The Dock has its own separate size override.
- evidence: read
- severity: low
- size: line
- cause: page icon CSS disagrees with the cell specification
- confidence: sure

## The fragmented Pixel page accepts a widget by shrinking it at the edge
- where: src/nuts/grid-scenarios/presets/pixel.ts:187 (PIXEL_PRESETS)
- scenario: Drag Weather 3×3 from the picker to the first column of the fourth row of Android Fragmented. The bottom two rows are free, so the cell resolver clamps the widget to 3×2 and returns a cell intent. The release moves it onto the page and renders it two rows tall, even though the preset requires an empty rectangle of the widget's own shape. A drop on this page should leave the 3×3 widget in the picker.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: fixed-footprint widget uses a cell drop that clamps spans at the edge
- confidence: sure

## Reordering a snapped window can flip the named Snap Layout
- where: src/nuts/grid-scenarios/presets/windows.ts:178 (WINDOWS_SNAP_PRESETS)
- scenario: In One Tall Left, Two Stacked Right, drag Terminal by its title before Edge. Terminal now takes the top-left cell and Edge's 1×2 span takes the right column. Explorer takes the bottom-left cell. Assigning a window in the preset should keep the three zone rectangles fixed.
- evidence: read
- severity: low
- size: function
- cause: movable window order also defines the snap zones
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

<!-- done: 5 findings, files read: 12 -->
