## Moving an icon into a vacant Pixel cell makes the next occupied-cell reorder use stale icon order
- where: src/nuts/grid-scenarios/presets/pixel.ts:54 (iconsReordered)
- scenario: In Android Fragmented, move app-1 from the first row to the first column of the last row. Then drop app-3 on the right half of app-1. App-3 takes the first occupied icon slot, ahead of app-2, instead of moving after app-1 in the on-screen icon sequence.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: vacancy drops change cell coordinates without changing childOrder, then the next reorder uses a neighbor from childOrder as if it were in cell order
- confidence: sure

## A Pixel widget resized to one cell participates in icon reordering
- where: src/nuts/grid-scenarios/presets/pixel.ts:41 (isIcon)
- scenario: In Android Fragmented, shrink the Clock widget to 1×1 using the grid resize handles. Drag an existing app over the Clock. The occupied-cell resolver now accepts the widget as an icon, and the commit can deal the Clock into another icon slot. The widget should stay where it was and refuse a drop onto it.
- evidence: read
- severity: medium
- size: function
- cause: classifies icons by their current footprint instead of the node's app or widget kind
- confidence: sure

## A hidden last icon makes a Pixel drop after the last visible icon land one slot early
- where: src/nuts/grid-scenarios/presets/pixel.ts:59 (iconsReordered)
- scenario: Build Android Full by Count, hide app-20 with Store.hideNode, then drop app-1 on the right half of app-19. The proposed order puts app-1 between app-19 and hidden app-20. The cell list excludes app-20, so the anchor lookup returns -1 and splice inserts app-1 before app-19. App-1 should take the last visible icon slot, after app-19.
- evidence: read
- severity: low
- size: function
- cause: uses an absent child as the cell anchor and passes -1 to splice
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

<!-- done: 3 findings, files read: 12 -->
