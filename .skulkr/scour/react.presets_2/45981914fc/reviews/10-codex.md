## A displaced drop preview can switch the hit from the top pane to an underlying pane
- where: src/react/presets/zone/ZoneShell.tsx:173 (ZoneShell)
- scenario: Register strip and a custom placed strategy that returns two overlapping panes in store order with depths 1.2 and 1.1. Enable split-on-drop with the default layout preview and drag a pane from another container into a split band shared by both panes. Both depths round to 1, and the preset paints the second pane on top. The initial hit reads the actual CSS depths and chooses the second pane. Once the split preview displaces the layout, the base-layout callback supplies the original fractional depths, and the same cursor position can resolve to the first pane. The base-layout hit should preserve the paint order of the undisplaced panes.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: base-layout hit testing bypasses preset paint depths
- confidence: sure

## A split preview can shade the dragged pane’s original slot
- where: src/react/presets/shell/SplitPreview.tsx:13 (presetSplitShade)
- scenario: Use a grid Zone with split-on-drop and a registry containing grid but no strip, then drag one imperative grid pane to the split band of a sibling. The split intent can be accepted, but the layout adapter needs strip to compute the prospective halves and returns the ordinary grid placements. The shade still treats the drag source’s existing rect as a prospective split half, so it covers the entire original source slot. With no prospective placement, the shade should use the target half from the element preview.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: requested layout preview treated as applied
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 2 findings, files read: 6 -->
