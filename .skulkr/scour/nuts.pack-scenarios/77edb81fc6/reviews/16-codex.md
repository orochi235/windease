## Switching to column preserves settings that column ignores
- where: src/nuts/pack-scenarios/strategies.ts:45 (withStrategy)
- scenario: Switch a grid preset configured with `{ cols: 3, justify: 'center' }` to column. Both entries pass single-entry validation and appear in the switched preset, but column fixes the column count and fills the available width, so it ignores `justify`. The switched config should retain the count and drop the ignored alignment. The same filtering lets `cols` and `columnWidth` survive together when switching a preset that carries both.
- evidence: read
- severity: low
- fix: src/nuts/pack-scenarios/strategies.ts
- size: function
- cause: config validation isolates each entry
- confidence: sure

## Importing the documented tree presets builds the 10,000-thumbnail fixture
- where: src/nuts/pack-scenarios/index.ts:1 (ALL_PRESETS re-export)
- scenario: Use the README's browser example that imports `TREE_PRESETS` and `presetToStore` from `windease/nuts` to render the i3 workspace with native ES modules. The nuts entry point loads the pack barrel, whose aggregate re-export loads `heavy.ts` and synchronously creates 10,000 boxes and preset nodes. This fixture is marked tests only and should be built when requested for timing.
- evidence: read
- severity: low
- fix: src/nuts/pack-scenarios/all.ts, src/nuts/pack-scenarios/heavy.ts, src/nuts/index.ts
- size: design
- cause: eager heavy fixture on the shared import path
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
