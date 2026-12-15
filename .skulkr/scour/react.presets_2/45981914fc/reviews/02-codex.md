## A fitted Zone loses its declared grid or flex item placement
- where: src/react/presets/zone/ZoneShell.tsx:192 (ZoneShell)
- scenario: Put a root Zone with a fixed viewport and fit="contain" in a CSS grid and pass style={{ gridArea: 'details' }}. The actual grid item is the fit frame, which auto-places, while gridArea goes on the absolutely positioned inner shell. The frame should occupy the requested grid area and measure that space. The zoomed scroll frame path already transfers item styles to the outer element.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: fitted frame receives sizing and clipping styles only
- confidence: sure

## Reordered imperative panes paint in their original order in an overlapping strip
- where: src/react/presets/shell/imperative-children.tsx:33 (useImperativeChildren)
- scenario: Render two store-owned panes in a Zone using a strip with overflowMode="overlap" in its config, and size the panes so they overlap. Reverse their childOrder with store.setChildOrder. The strip recomputes their positions but gives both rectangles z=0, so the pane that mounted second still paints on top. The strip contract says the last pane in the current child order paints on top.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/AbsoluteWrapper.tsx
- size: function
- cause: stable DOM order also decides the paint order for equal-depth placements
- confidence: sure

## A flow-only Zone ignores the documented drop axis override
- where: src/react/presets/shell/PresetShell.tsx:95 (PresetShell)
- scenario: Declare a flow Zone without a strategyId, pass config={{ axis: 'x' }} and acceptsDrops, and use a custom dropIntent callback to implement horizontal insertion in a non-flex layout whose measured panes currently line up vertically. The callback receives axis 'y' from the geometry, even though the flow documentation says an explicit config axis overrides inference. The test for a dormant strip deliberately leaves the strip strategy's axis inactive, but this Zone has no strip strategy or other layout that owns the setting.
- evidence: read
- severity: low
- fix: README.md
- size: design
- cause: forwarding the axis is gated on placed layout
- confidence: sure

## The split shade can paint over a pane above the split target
- where: src/react/presets/shell/SplitPreview.tsx:14 (SplitPreview)
- scenario: In a placed Zone with splitPreview="element", use an overlapping strip with a rear pane's left edge still exposed. Hover near the top edge of that exposed part to preview a split. Both strip placements have z=0, and the standalone shade with zIndex=0 is later in the DOM than either pane. It tints the foreground pane wherever the prospective half overlaps it. The shade should stay at the target pane's paint depth, including its ordering among peers at the same z.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/AbsoluteWrapper.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: preview depth uses rectangle z without the DOM-order tie breaker
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 4 findings, files read: 6 -->
