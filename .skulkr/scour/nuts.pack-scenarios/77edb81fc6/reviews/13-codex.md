## The power-of-two atlas describes occupied-area density as whole-sheet utilization
- where: src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)
- scenario: Select the 1024×1024 TexturePacker preset. Its 320 seeded sprites total 767,040 square pixels, so even placing every sprite leaves at least 26.8% of that sheet empty. The preset says skyline should waste under 3%. The story and test measure empty space only inside the bounding rectangle of the placed sprites, so the preset should name that rectangle as its denominator.
- evidence: read
- severity: low
- fix: src/layout/pack.exotic.test.ts
- size: line
- cause: density denominator mislabeled
- confidence: sure

## The van preset reports the discarded rotated pass as the result of enabling rotation
- where: src/nuts/pack-scenarios/presets/cargo.ts:63 (vanLoad)
- scenario: Open Flat-pack furniture order with its default skyline strategy, where rotation is enabled. The returned arrangement places seven upright boxes because the packer compares both passes and discards the five-box pass. The displayed stress text says turning loads five without explaining the fallback, so it does not account for the story's seven placed and zero turned.
- evidence: read
- severity: low
- fix: src/nuts/pack-scenarios/presets/cargo.ts
- size: line
- cause: description omits upright fallback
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
