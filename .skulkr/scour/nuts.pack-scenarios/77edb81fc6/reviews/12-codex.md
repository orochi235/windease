## The TexturePacker preset understates waste on its power-of-two sheet
- where: src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)
- scenario: Open the default 1024×1024 TexturePacker preset. Its advertised under-3% waste describes the tight bounding rectangle of the placed sprites. The seeded 320 sprites total 767,040 px², so even placing all of them leaves 26.85% of the declared sheet empty. The next smaller power-of-two sheet has at most 524,288 px². The preset should identify which rectangle the percentage measures.
- evidence: read
- severity: low
- fix:
- size: line
- cause: occupied bounds used as the sheet area
- confidence: sure

## Switching a preset to a packer keeps the previous strategy's saved state
- where: src/nuts/pack-scenarios/strategies.ts:41 (withStrategy)
- scenario: Pass the exported FANCYZONES preset to packScenario with 'shelf'. The resulting shelf Scenario carries the floating-grid anchor map as state because the root spread copies mechanics.state and presetScenario reads it back from the store. A strategy switch through store.setStrategy drops the old strategy's state, and shelf should start without that state here too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strategy-specific state copied with the root
- confidence: sure

## A packer override retains incompatible options that share a key
- where: src/nuts/pack-scenarios/strategies.ts:46 (withStrategy)
- scenario: Switch the exported AMIGA_SCREENS preset from desktop to shelf. The desktop option overflowMode: 'clip' survives because shelf declares overflowMode. Shelf accepts 'scroll' and 'unplaced', so the resulting preset fails the shelf config check and silently uses scrolling during layout. The converted config should omit the unsupported value.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: config filtering checks names without checking values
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

<!-- done: 3 findings, files read: 14 -->
