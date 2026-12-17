## A cross-zone layout split shades part of the destination instead of the incoming pane's slot
- where: src/react/presets/shell/SplitPreview.tsx:17 (presetSplitShade)
- scenario: Drag a panel from one zone onto the top edge of a panel in another strip zone with the default layout split preview. The prospective layout puts the incoming panel in the top half and the destination panel in the bottom half. Because the incoming panel is not rendered by the destination zone, the shade falls back to the top half of the already-shrunk destination panel. It should cover the incoming panel's entire prospective slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shade geometry depends on whether its pane has local DOM
- confidence: sure

## Zones publish incomplete placement availability to focus consumers
- where: src/react/presets/zone/ZoneShell.tsx:180 (ZoneShell)
- scenario: Mount a CSS-flow Zone, register and show a focusable child imperatively, and omit renderImperative. No child DOM is drawn, but geometry.isPlaced(child) reports undefined instead of false. A placed Zone also reports undefined when a custom strategy omits a visible pane from placements and omits the optional unplaced list, even as the shell explicitly hides that pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus publication misses DOM omissions and synthesized unplaced IDs
- confidence: sure

## Preset paint normalization drops the extra layer of sticky grid resize handles
- where: src/react/presets/shell/SplitPreview.tsx:88 (presetAffordances)
- scenario: Render a horizontally scrollable grid Zone with affordances and sticky column-heading cells that can change span. Grid gives each sticky cell's resize grip a depth one above the cell so its hit area stays above sticky chrome. The preset replaces that depth with the cell's own layer. When the hit area crosses a neighboring sticky cell of the same strategy depth that paints later in Store order, the neighbor can cover that part of the grip instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: owner depth replaces the strategy's affordance depth offset
- confidence: sure

## Whole-panel grips lose touch dragging when their shell uses display contents
- where: src/react/presets/shell/PresetShell.tsx:318 (PresetShell)
- scenario: In a scrollable flex layout, give a draggable Panel style={{ display: 'contents' }} and put an ordinary element inside it. Dragging from that child works with a mouse, but the shell's inline touch-action has no box to apply to. A moving touch can therefore scroll and cancel the pointer stream instead of dragging the panel. The standalone DragHandle applies the touch claim to element children for this display mode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-panel grips omit display-aware touch binding
- confidence: sure

## Root Zones silently discard a placement declaration
- where: src/react/presets/zone/Zone.tsx:120 (Zone)
- scenario: Move a Zone with placement={{ size: { w: 240 } }} out of its JSX parent and render it as a root. It mounts successfully and silently discards the placement. The constructor rejects placement without a parent, so the preset should surface the missing parent instead of making the same declaration look accepted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the root factory strips placement before constructor validation
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 5 findings, files read: 6 -->
