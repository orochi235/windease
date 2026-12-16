## A placed Zone can render a JSX child the strategy omitted
- where: src/react/presets/shell/PresetShell.tsx:158 (PresetShell)
- scenario: A registered custom strategy lays out two visible children by returning one placement and an affordances array, omitting the optional unplaced field. The omitted JSX panel gets a display:contents placement wrapper and appears in normal flow, where it is also harvested for drops. The same child rendered with renderImperative stays out of view. Once the parent's strategy has run, a child with no placement should be withheld on both paths.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: concealment relies only on the optional unplaced list
- confidence: sure

## The split hit-test can switch panes as soon as the preview opens
- where: src/react/presets/zone/ZoneShell.tsx:173 (ZoneShell)
- scenario: A custom overlapping horizontal layout places A and then B over the same 100px square, at depths 0.4 and 0.1. The preset rounds both depths to 0 and paints B on top. At the middle of the top edge an incoming drag initially previews splitting B. Once the preview displaces the DOM, readDrawnLayout returns raw depths to the hit-test, so the same pointer position resolves to A instead. The base-layout and DOM hit paths should agree on the top pane.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: base layout bypasses CSS depth normalization
- confidence: sure

## A lower pane's drag handle can intercept presses on the pane above it
- where: src/react/presets/shell/SplitPreview.tsx:44 (presetPlacedPaint)
- scenario: A custom layout places two overlapping panes at depth 0 and emits a drag affordance at depth 0 over the lower pane's exposed edge. The upper pane has CSS depth 1 after tie allocation. The lower pane's affordance is raised to the top of the tied layer, also depth 1, and paints later than both panes. Its hit pad can therefore grab a press on the upper pane just inside the overlap, manipulating the lower pane. A child-owned affordance should paint with that child.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx, src/react/affordance-hit.ts
- size: function
- cause: affordance remapping discards child identity and built-in handles have a minimum CSS depth
- confidence: sure

## A split fallback shades the dragged pane's old slot
- where: src/react/presets/shell/SplitPreview.tsx:13 (presetSplitShade)
- scenario: A desktop Zone with two imperative windows accepts same-zone splits and uses the default layout preview. Its strategy registry contains desktop but omits strip. The host returns the original placements with isPreview false because it has no split strategy. The shade still reads the dragged window's existing rect as the projected half, so it covers the entire old window at its original position. If projected halves are unavailable, the shade should use the fallback half of the target window.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: preview mode is treated as proof that the current layout contains projected halves
- confidence: sure

## An undrawn desktop window still has interactive controls
- where: src/react/presets/zone/ZoneShell.tsx:214 (ZoneShell)
- scenario: A desktop Zone has affordances enabled and configures close and minimize controls. Register a visible window imperatively and omit renderImperative so the node reserves a slot without drawing. The Zone correctly excludes it from renderedLayout, but still renders the close and minimize buttons from layout.affordances. A keyboard user can tab to and activate controls for an invisible window. A slot without rendered chrome should not expose that window's controls.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx
- size: function
- cause: child-owned affordances bypass the rendered-child filter
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 5 findings, files read: 6 -->
