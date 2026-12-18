## A cross-parent layout split shade uses the destination pane's paint layer
- where: src/react/presets/shell/SplitPreview.tsx:17 (presetSplitShade)
- scenario: Drag a pane from one container into another placed preset and hold over a split edge with the default layout preview. The preview layout contains the incoming pane's prospective rect, but the target's drawn map omits the pane because its JSX or imperative renderer still belongs to the source. The shade takes the incoming rect from the full layout while being emitted by the onto pane's wrapper, which overrides its z-index with the onto pane's paint depth. If the prospective halves straddle a paint layer (for example in an overlapping layout), the shade is occluded or covers a pane that should be above it. The shade should use the incoming placement's paint layer when using that placement's geometry.
- evidence: read
- severity: low
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: function
- cause: shade geometry and paint owner use different placement sets
- confidence: likely

## Shift+Arrow reorders a placed preset that immediately restores JSX order
- where: src/react/presets/shell/PresetShell.tsx:92 (PresetShell)
- scenario: Mount two focusable JSX panels in a horizontal strip Zone with a fixed viewport and no sort, raise, or reorder option. Focus the first panel and press Shift+Right. The placed shell skips registration of its sibling reorder policy, so the focus registry permits the move and the store emits the reorder. The same shell then reconciles the unchanged JSX order and puts the panel back. The keyboard move should be declined for this JSX-controlled arrangement, as it is for the equivalent flow shell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sibling reorder policy is registered only for flow containers
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 2 findings, files read: 6 -->
