## Switching to column retains config the destination ignores
- where: src/nuts/pack-scenarios/strategies.ts:45 (withStrategy)
- scenario: Switch a grid preset with three fixed-width columns and `config: { cols: 3, cell: { w: 120 }, justify: 'center' }` to `column`. The switch correctly drops `cell`, but retains both `cols` and `justify`. Column stretches the three tracks across the full viewport and ignores centering in fixed-count mode. The resulting preset carries an ignored option and triggers the destination's config diagnostic. The switch should keep the fixed count and drop the now-inapplicable justification.
- evidence: read
- severity: low
- fix:
- size: function
- cause: isolated field validation misses destination config conflicts
- confidence: sure

## Switching a strict cell-drop preset to a packer can refuse every drop
- where: src/nuts/pack-scenarios/strategies.ts:45 (withStrategy)
- scenario: Switch the repository's `grafana-node-exporter` preset to shelf and render its root in a standard `Container` with a `DragProvider`. The switch retains `drop: { cell: 'displace', fit: 'refuse' }` because the checker accepts `drop` as a container-level key. On dragging a sized pane from another container onto that root, the host returns `undefined` for the cell probe because shelf has no `cellAt`. The default drop-intent handler then rejects the drop at every position. The switch should remove the cell-only rule and allow normal packer insertion while preserving any supported structural drop options.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy-specific cell behavior retained as shared container config
- confidence: sure

## Files read

src/nuts/pack-scenarios/all.ts
src/nuts/pack-scenarios/catalog.ts
src/nuts/pack-scenarios/heavy.ts
src/nuts/pack-scenarios/helpers.ts
src/nuts/pack-scenarios/index.ts
src/nuts/pack-scenarios/pathological.ts
src/nuts/pack-scenarios/presets/atlases.ts
src/nuts/pack-scenarios/presets/cargo.ts
src/nuts/pack-scenarios/presets/feeds.ts
src/nuts/pack-scenarios/presets/glyphs.ts
src/nuts/pack-scenarios/presets/index.ts
src/nuts/pack-scenarios/presets/justified.ts
src/nuts/pack-scenarios/presets/pages.ts
src/nuts/pack-scenarios/strategies.ts
<!-- done: 2 findings, files read: 14 -->
