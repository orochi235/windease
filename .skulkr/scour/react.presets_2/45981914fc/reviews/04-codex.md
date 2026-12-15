## A fitted Zone loses its authored grid or flex item placement
- where: src/react/presets/shell/PresetShell.tsx:286 (PresetShell)
- scenario: Place a nested Zone with a fixed viewport, fit="contain", and style={{ gridColumn: '2' }} in a CSS grid Zone → the fitted frame is the grid item, but gridColumn stays on the absolutely positioned inner shell, so the frame is auto-placed instead of starting in column two. The same happens to authored flex item order when the parent has no generated flow order.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/useContainerLayout.ts
- size: function
- cause: fitted frame receives generated order but not authored item styles
- confidence: sure

## Flow presets ignore the documented drop-axis override
- where: src/react/presets/shell/PresetShell.tsx:95 (PresetShell)
- scenario: Give a flow Zone with acceptsDrops a flex column, config={{ axis: 'x' }}, and a dropIntent callback → the callback receives 'y' from the CSS inference and the built-in path also uses the inferred axis. The README's flow layout section explicitly says config.axis overrides inference.
- evidence: read
- severity: medium
- size: line
- cause: explicit axis forwarded only for strategy-placed children
- confidence: sure

## Drop hit-testing misses the paint depth of fitted flow panes
- where: src/react/presets/shell/PresetShell.tsx:301 (PresetShell)
- scenario: In a flow Zone with acceptsDrops and splitOnDrop, overlap two fitted child Zones by assigning their frames the same CSS grid area. Call store.raise(first), then drag a third pane over a split band where the two Zones overlap → the first Zone's frame paints on top, but hit-testing reads z-index from the inner data-node shells and resolves the tie to the second Zone.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: paint depth is applied to a frame the drop measurement skips
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 3 findings, files read: 6 -->
