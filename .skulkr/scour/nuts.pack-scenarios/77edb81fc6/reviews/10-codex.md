## Switching a preset to a packer carries over the old strategy's saved state
- where: src/nuts/pack-scenarios/strategies.ts:41 (withStrategy)
- scenario: Pass a desktop preset whose root has saved strategy state to the exported `packScenario(preset, 'shelf')`. The copied mechanics keep the desktop state. `presetToStore` installs that state on the shelf container, and `presetScenario` returns it as shelf state. Switching strategies should discard the outgoing strategy's state, as `setStrategy` does. The packers all declare void state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: copying strategy-owned state with root mechanics
- confidence: sure

## Strategy overrides carry across config values the destination rejects
- where: src/nuts/pack-scenarios/strategies.ts:46 (withStrategy)
- scenario: Convert a grid preset using the documented `justify: 'between'` to column with `withStrategy`. The key survives because both strategies have a `justify` field. Column only accepts start, center and end, so the converted preset still advertises an unsupported setting and the layout silently puts the columns at the start. The converted config should omit the grid-only value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: config filtering checks key names only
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
