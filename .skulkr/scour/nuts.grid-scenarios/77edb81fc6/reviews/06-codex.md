## Grafana’s full-width row headers clip the title and its drag handle
- where: src/nuts/grid-scenarios/presets/grafana.ts:18 (GRAFANA_CSS)
- scenario: Open the Grafana preset and look for “Quick CPU / Mem / Disk.” The 30px row has 12px of vertical padding and renders both a 14px title and a “Requested 24×1” line in a flex column. The span line keeps its intrinsic height, so the overflow-hidden title shrinks to a sliver or disappears. The header should show its name and expose the title as a usable handle.
- evidence: read
- severity: low
- size: line
- cause: span annotation competes with the title in a one-track header
- confidence: sure

## Reordering a Windows 11 Snap window can make it disappear
- where: src/nuts/grid-scenarios/presets/windows.ts:178 (WINDOWS_SNAP_PRESETS)
- scenario: Drag Edge by its title from the tall left pane to the end of the order, past Explorer. The capped grid accepts an in-parent reorder. Terminal and Explorer then take the two cells of the top row, leaving only two cells in the bottom row. Edge needs two vertically adjacent cells, so it becomes unplaced. The preset promises three fixed zones and should keep all three windows visible after an accepted gesture.
- evidence: read
- severity: medium
- size: function
- cause: fixed snap zones implemented as freely reorderable first-fit spans
- confidence: sure

## Touching an iOS or Pixel icon starts a drag without the described hold
- where: src/nuts/grid-scenarios/presets/ios.ts:58 (IOS_PRESETS), src/nuts/grid-scenarios/presets/pixel.ts:68 (pixelHome)
- scenario: On a touch device, swipe from a home-screen icon without pausing. The home screen claims the touch with `reorder: true` and starts dragging the icon after the normal movement threshold. A quick swipe should leave the icon in place, with a stationary hold required before dragging as described in both presets.
- evidence: read
- severity: low
- fix: src/nuts/grid-scenarios/presets/ios.ts, src/nuts/grid-scenarios/presets/pixel.ts
- size: line
- cause: hold-to-drag option omitted from touch reorder sources
- confidence: sure

## Windows 8 Start tile drops ignore which column the pointer is in
- where: src/nuts/grid-scenarios/presets/windows.ts:137 (WINDOWS_START_PRESETS)
- scenario: Drag a small Start tile horizontally over two different columns at the same height. This preset enables reordering for a column-flow grid without a column-aware drop intent. The story resolves both positions against the same vertical midpoint list and gives them the same insertion index, even when the destination tiles are far apart in child order.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticGrid.stories.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: vertical-only insertion for a grid that wraps into columns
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

<!-- done: 4 findings, files read: 12 -->
