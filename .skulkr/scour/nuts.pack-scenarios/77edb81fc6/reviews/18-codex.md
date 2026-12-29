## Switching a preset to column can retain config that column ignores
- where: src/nuts/pack-scenarios/strategies.ts:45 (withStrategy)
- scenario: Switch a grid preset configured with `cols: 3, justify: 'center'` to column. Both values pass the singleton checks and appear in the converted preset. Column fixes the width of each column to fill the viewport when `cols` is set, so it ignores `justify` and its full config check flags the returned bag. The conversion promises to keep only config the destination accepts.
- evidence: read
- severity: low
- fix: src/nuts/pack-scenarios/strategies.ts
- size: function
- cause: per-entry validation skips cross-key conflicts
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
