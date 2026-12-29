## The 10,000-thumbnail fixture advertises a frame budget its regression check does not enforce
- where: src/nuts/pack-scenarios/heavy.ts:10 (tenThousand)
- scenario: Run the documented scale case with a packer that takes 100 ms → the 2,000 ms limit in src/layout/pack.exotic.test.ts:558 passes even though the run misses an ordinary 60 Hz frame by several frames. The preset should describe the scale check it actually uses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixture description and timing threshold disagree
- confidence: sure

## The TexturePacker preset calls occupied-bounds density sheet utilization
- where: src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)
- scenario: Open the 1024×1024 power-of-two sheet → the stress text says skyline should waste under 3%, but the seeded sprites total 767,040 px², so even placing every sprite leaves at least 26.8% of that sheet empty. The comparison in src/layout/pack.exotic.test.ts uses the bounds of placed sprites. The preset should identify those bounds as the denominator.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the density metric's denominator is omitted
- confidence: sure

## The van preset reports the discarded rotation pass as the load with turning enabled
- where: src/nuts/pack-scenarios/presets/cargo.ts:63 (vanLoad)
- scenario: Open the van preset using its own skyline configuration → the stress text says turning loads five boxes, while the story shows seven placed and zero turned. The bounded skyline strategy compares its greedy turning pass with the upright pass and uses the latter when it places more. The text should identify five as the discarded pass and seven as the result with turning enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the fixture description omits the upright fallback
- confidence: sure

## The Pinterest spotlight is wider than the full-bleed module described by the preset
- where: src/nuts/pack-scenarios/presets/feeds.ts:13 (pinterestFeed)
- scenario: Open the feed at its default 1020 px width → the 1200 px spotlight spans all four columns from x=0, but column layout retains its 1200 px width and reports 180 px of horizontal overflow. A full-bleed module would end at the feed edge. If the oversized module is intentional for the span stress case, the description should identify the overflow.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a fixed oversized footprint is described as full bleed
- confidence: sure

## Switching a preset to a packer carries over the previous strategy's state
- where: src/nuts/pack-scenarios/strategies.ts:41 (withStrategy)
- scenario: Pass the repository's FANCYZONES preset to `packScenario(preset, 'shelf')` → the returned shelf scenario includes the floating grid's saved `at` positions in `state`. The public helper accepts this preset, and the copied state is also persisted if the caller builds a store from `withStrategy(preset, 'shelf')`. The strategy switch should drop the outgoing root's state as the documented Store strategy switch does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: spreading mechanics retains strategy-specific state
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
<!-- done: 5 findings, files read: 14 -->
