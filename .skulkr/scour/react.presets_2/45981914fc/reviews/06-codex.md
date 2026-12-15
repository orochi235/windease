## Explicit child sorting is skipped when the preset moves to a fresh store
- where: src/react/presets/shell/PresetShell.tsx:226 (PresetShell)
- scenario: Mount a Zone under the exported `Context.Provider` with JSX children A and B and a stable custom sort that returns B before A. Replace the context value with a fresh Store while keeping the components mounted. The children register in JSX order in the new store. The shell compares the new declaration with the old store's cached declaration and skips sorting, leaving A before B instead of B before A.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: sort cache omits store identity
- confidence: sure

## Store reordering leaves block-flow panes in their old visual positions
- where: src/react/presets/shell/PresetShell.tsx:282 (PresetShell)
- scenario: Mount a flow Zone with `config={{ reorder: true }}` and two block panes in normal vertical block flow. Drag the second pane before the first. The store preserves the new order and the shell sets CSS `order`, which has no effect on those block children. Imperative panes have the same failure because their wrapper DOM order is retained once `flowOrder` exists. Subsequent drop intent calculations use the new store order while the screen still shows the old order.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/presets/shell/imperative-children.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: flow ordering assumes a flex or grid parent
- confidence: sure

## Fitting a nested Zone drops its authored grid placement
- where: src/react/presets/zone/ZoneShell.tsx:192 (ZoneShell)
- scenario: In a CSS-grid flow Zone, give a nested Zone `style={{ gridColumn: '2' }}`. Add a designed viewport and `fit="contain"` to the nested Zone. Its frame becomes the outer grid item and is auto-placed, while `gridColumn` remains on the absolutely positioned inner shell. The fitted zone moves out of the explicitly requested column.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: fit frame omits authored parent-layout styles
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
