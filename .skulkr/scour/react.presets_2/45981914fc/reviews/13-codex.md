## A cross-zone layout split shades half of the already-shrunken target
- where: src/react/presets/shell/SplitPreview.tsx:17 (presetSplitShade)
- scenario: Drag an imperative pane from one Zone onto the right split band of a pane in another Zone using a vertical strip and the default splitPreview="layout". The destination preview has already laid out the target on the left and the incoming pane on the right. The destination cannot draw an incoming pane it does not yet own, so drawn.has(sourceId) is false. splitPreviewStyle then halves the target's already-shrunken rect and shades inside the target instead of shading the incoming pane's prospective right half.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: source wrapper availability controls which geometry is shaded
- confidence: sure

## A Zone reports concealed and undrawn panes as having unknown placement
- where: src/react/presets/zone/ZoneShell.tsx:180 (ZoneShell)
- scenario: Mount a CSS-flow Zone under a GeometryProvider and register and show a focusable child through the store without supplying renderImperative. There is no DOM or placement, and renderedPresetLayout only adds undrawn IDs it finds in placements. The equivalent flow Panel publishes false for the child. The Zone also loses explicit geometry withholding when a custom placed strategy omits a JSX pane from placements without supplying the optional unplaced list. presetUnplaced conceals it in the DOM, but ZoneShell publishes the strategy's list instead. In both cases isPlaced(child) returns undefined rather than false, which can make the accessibility layer treat the child as available when announcing an arrival.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry publication excludes undrawn panes only when they had strategy rects
- confidence: sure

## Switching a store-rendered ancestor to flow remounts nested preset content
- where: src/react/presets/shell/PresetShell.tsx:295 (PresetShell)
- scenario: Render a store-owned container pane with <Container chrome>. Have its chrome mount a <Zone parentId={node.id}> with a stateful editor inside. The layout scope supplied by Container belongs to the pane's parent, so it has no rect for the nested Zone. Even so, the Zone adds an AbsoluteWrapper because the enclosing scope's mode is placed. When that Container switches to CSS flow, the scope changes mode and has no preserveChildBoxes flag, so the Zone drops the wrapper, remounting the editor. The shell's registry observer also stays bound to the detached div because its effect depends on the stable ref object. Changing the ancestor's layout should preserve the editor and keep its registry attached to the live shell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper presence depends on an enclosing layout that does not own the preset
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
