## A split preview can switch to a pane underneath the painted target
- where: src/react/presets/zone/ZoneShell.tsx:173 (readDrawnLayout)
- scenario: A registered strategy overlaps two panes at depths 2.4 and 2.1 in that Store order. The preset rounds both depths to 2 and paints the second pane on top. A split drag initially hits the second pane using its DOM depth. Once the preview is active, readDrawnLayout hands the hit-test the raw strategy depths, so the same pointer position selects the first pane. The hover and final drop should use the same stacking order as the painted base layout.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: preview hit-testing bypasses the CSS depth mapping
- confidence: sure

## A handle on a lower pane intercepts presses over a higher pane at tied depth
- where: src/react/presets/shell/SplitPreview.tsx:45 (presetPlacedPaint)
- scenario: A registered layout gives two overlapping panes depth 2 and emits a click affordance over the first pane at depth 2 with its childId. The preset paints the first pane at 2 and the second at 3, but promotes the first pane's affordance to 3 as well. The affordance is rendered after the panes and receives clicks inside the overlap even though the second pane covers that control. A child-specific handle should move to its own pane's mapped depth.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: depth remapping ignores the affordance's child
- confidence: sure

## Flow reordering leaves block-layout panes in their old positions
- where: src/react/presets/shell/PresetShell.tsx:297 (PresetShell)
- scenario: Render a flow Zone with config.reorder enabled and ordinary block CSS, then drag the second declared Panel before the first. The drop updates childOrder, but the preset changes only CSS order on the children and their DOM order stays fixed. Block layout ignores order, so the panes stay in place while the insertion hit-test uses the new Store order. The pane arrangement and subsequent insertion decisions should agree.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/shell/imperative-children.tsx
- size: design
- cause: Store order is projected only through CSS order
- confidence: sure

## Files read
src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
