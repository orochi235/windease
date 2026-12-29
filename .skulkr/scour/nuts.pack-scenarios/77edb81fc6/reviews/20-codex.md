## Switching a grid preset to masonry retains alignment that masonry ignores
- where: src/nuts/pack-scenarios/strategies.ts:46 (withStrategy)
- scenario: Put the grid justification test's `{ cols: 4, justify: 'end' }` config on a grid Preset and call `withStrategy(preset, 'column')`. Both keys pass the destination check in isolation, so the returned preset still advertises end alignment. Column's fixed-count mode consumes the entire column band, computes zero alignment slack, and declares `justify` ignored in the presence of `cols`. The adapter should retain the fixed count and omit the ineffective alignment from the converted preset.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: destination config checked one key at a time without conflict rules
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
