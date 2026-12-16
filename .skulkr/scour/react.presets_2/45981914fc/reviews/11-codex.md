## A Zone uses the vertical drop axis for a horizontal strip registered under an alias
- where: src/react/presets/shell/PresetShell.tsx:104 (PresetShell)
- scenario: Register the built-in stripStrategy under "dock" and render a Zone with strategyId="dock", acceptsDrops, and config={{ fill: true }}. The default strip axis lays two panes side by side. The drop hook receives the registration key and defaults to 'y' because it only recognizes the literal key "strip". Moving the cursor left to right at a fixed height cannot select different insertion seams in that row.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: deriving the default axis from a caller-chosen registry key
- confidence: sure

## A live split can switch to the pane behind the one it first targeted
- where: src/react/presets/zone/ZoneShell.tsx:173 (ZoneShell)
- scenario: Use a placed Zone with splitOnDrop and an overlapping layout that puts A then B in childOrder at the same screen rect, with A's z at 0.4 and B's at 0.2. Both depths round to zero, so presetPlacedPaint paints B above A. At the upper edge of the overlap in a horizontal layout, the first hit-test reads CSS depth and offers a split onto B. After the layout preview displaces the row, readDrawnLayout returns the raw base depths. A second sample at the same point, including at release, ranks A above B and targets A.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: the undisplaced hit-test uses raw strategy depth instead of the preset's paint depth
- confidence: sure

## A rear pane's handle can intercept presses on the pane in front
- where: src/react/presets/shell/SplitPreview.tsx:45 (presetPlacedPaint)
- scenario: A custom Zone strategy draws two overlapping panes A and B in that order at z=2, with a pane-owned drag handle for A also at z=2 and inside the overlap. The preset gives A depth 2 and B depth 3. It gives A's handle depth 3 as well, then renders it after B. Pressing B where the hidden handle overlaps it starts a gesture on A instead.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: pane-owned handles inherit the top of the original depth group
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
