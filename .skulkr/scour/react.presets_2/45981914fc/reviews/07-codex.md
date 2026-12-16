## Split hit-testing can switch to the covered pane after the preview opens
- where: src/react/presets/zone/ZoneShell.tsx:173 (readDrawnLayout)
- scenario: A custom layout draws two overlapping panes at depths 0.4 and 0.1, in that store order. Both depths round to zero, so the preset paints the second pane on top. Hover an external pane over their shared split band. The initial DOM hit-test selects the visible second pane, but once the preview displaces the row, the hit-test samples the base layout through readDrawnLayout. Its unrounded depths make the first pane win at the same pointer position, so a subsequent sample or release can split the covered pane.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: preview hit-testing bypasses the preset's CSS depth mapping
- confidence: sure

## A mixed flow zone can display a different order from its locked store order
- where: src/react/presets/zone/ZoneShell.tsx:144 (ZoneShell)
- scenario: Use a flex flow Zone with one JSX Panel and one store-owned pane drawn by renderImperative, with no sort, order, rank, pin, raise or reorder declaration. Set the Zone's arrange lock and use store.setChildOrder with force to put the imperative pane first. The store accepts that order and JSX reconciliation leaves it alone under the lock, but the shell emits the JSX pane first and publishes no CSS order. The visible row contradicts childOrder even though its flex layout supports CSS ordering.
- evidence: read
- severity: low
- fix: src/react/presets/layout-hooks.ts
- size: function
- cause: flow slots are omitted when order differs without an ordering prop
- confidence: sure

## Measuring a nested flow zone breaks named CSS grid areas
- where: src/react/presets/shell/PresetShell.tsx:366 (PresetShell)
- scenario: Put a nested flow Zone inside a placed strip and style it as a grid with `gridTemplateAreas: '"main side"'`. Give its children `gridArea: 'main'` and `gridArea: 'side'`. With `hints.sizing.h: 'content'`, the shell inserts a measurement box that becomes the children's grid container. It inherits the grid tracks but omits the named areas, so the children resolve their area names against an implicit grid and can land in different cells. Enabling content measurement should preserve the grid the host declared.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: line
- cause: measurement wrapper inherits an incomplete set of grid properties
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
