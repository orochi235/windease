## An incoming split shade can paint under a lower-depth control
- where: src/react/presets/shell/SplitPreview.tsx:95 (presetPlacedPaint)
- scenario: A placed Zone's strategy gives an overlapping pane depth 2.1, a shared control depth 2.2, and a cross-zone split preview's undrawn incoming half depth 2.3. The shade is assigned the pane's CSS layer, below the control, even though the incoming half's strategy depth puts it above both.
- evidence: read
- severity: low
- size: function
- cause: vacant pane depth lookup ignores intervening control layers
- confidence: sure

## A Zone declared in flow ignores a live change to placed rendering
- where: src/react/presets/zone/Zone.tsx:180 (Zone)
- scenario: Mount a Zone with a registered strip strategy and hints={{ render: 'flow' }}, then switch it to placed rendering with store.setHints(id, { render: 'placed' }). The live hint changes and core arrangement recognizes the strip, but the unchanged JSX hint keeps the Zone's layout host disabled and leaves the panes in CSS flow. Layout and the core should follow the same live hint.
- evidence: read
- severity: medium
- size: function
- cause: layout host gate reads the declared render hint
- confidence: sure

## An explicit Zone sort does not reconcile a store reorder
- where: src/react/presets/sibling-order.ts:89 (useSiblingOrder)
- scenario: Mount a Zone with config.reorder enabled and a stable custom sort that keeps a named imperative inbox first while leaving other panes in their current store order. Drag the inbox behind another pane. Only the order of unpinned IDs changes, so the cache skips the callback even on a subsequent host render and the inbox stays out of its required slot. The callback's documented currentChildIds input changed, and an explicit sort is the documented override for preserving the user's order.
- evidence: read
- severity: medium
- size: design
- cause: sort cache ignores order of unpinned children
- confidence: sure

## Zone's imperative renderer docs promise an absolute box in flow
- where: src/react/presets/zone/Zone.tsx:53 (ZoneOptions)
- scenario: In a Zone with hints={{ render: 'flow' }}, register and show an imperative child and supply renderImperative. Its returned content participates in CSS flow, with no absolute position or strategy-computed rect. The prop docs say the renderer always uses an absolute-positioned box at a strategy rect and omit the flow behavior.
- evidence: read
- severity: low
- size: line
- cause: renderer documentation only describes placed mode
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/sibling-order.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 4 findings, files read: 7 -->
