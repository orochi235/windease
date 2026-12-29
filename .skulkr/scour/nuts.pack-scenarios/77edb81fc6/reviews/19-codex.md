## Switching a centered fixed-column grid to masonry leaves an ignored option in the preset
- where: src/nuts/pack-scenarios/strategies.ts:46 (withStrategy)
- scenario: Switch a grid preset with `cols: 4`, `cell: { w: 64, h: 48 }`, `gap: 8`, and `justify: 'center'` to `column`. That combination centers a four-icon grid in `src/layout/grid/justify.test.ts`. The switch drops `cell` but retains both `cols` and `justify`. Column expressly ignores `justify` with `cols`, so the converted preset still advertises centering and its full config fails the destination's conflict check. The converted config should contain only effective destination options.
- evidence: read
- severity: low
- fix: src/nuts/pack-scenarios/strategies.ts
- size: function
- cause: config entries checked individually without destination conflicts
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

<!-- done: 1 findings, files read: 14 -->
