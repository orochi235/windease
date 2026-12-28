## A Zone declared in flow ignores a later store change back to strategy layout
- where: src/react/presets/zone/Zone.tsx:180 (Zone)
- scenario: Mount a Zone with a registered strip strategy, `hints={{ render: 'flow' }}`, and two children. Switch it to strategy layout with `store.setHints(id, { render: undefined })`, as the flow toggle in FlowMode.stories.tsx does for a store-backed container. The store clears the flow hint, but the Zone keeps its layout host disabled because it tests the original JSX hint. The panes stay in CSS flow and the strip's seams never appear.
- evidence: read
- severity: medium
- size: function
- cause: host activation reads the declared hint instead of the published hint
- confidence: sure

## A Zone with controls but no placements loses fractional control stacking
- where: src/react/presets/shell/SplitPreview.tsx:69 (presetPlacedPaint)
- scenario: A registered strategy returns no pane placements and draws overlapping container controls, emitting a control at z=2.4 before one at z=2.1. A Zone with affordances enabled sends both to the renderer without allocating their paint layers. Both hit boxes round to z-index 2, and the lower control is drawn later and takes the click. The controls should retain their layer ordering even when the layout currently shows no panes.
- evidence: read
- severity: low
- size: line
- cause: empty-placement early return skips control depths
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/sibling-order.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 2 findings, files read: 7 -->
