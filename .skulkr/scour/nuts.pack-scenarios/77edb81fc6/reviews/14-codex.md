## The van story reports the discarded five-box rotation attempt as a load result
- where: src/nuts/pack-scenarios/presets/cargo.ts:63 (vanLoad)
- scenario: Open Flat-Pack Van Floor with its preset skyline strategy. The stress text says turning boxes loads five, but the preset already enables rotation and bounded overflow. Skyline compares the five-box attempt with the seven-box upright attempt and returns seven placements with zero turns. The text should identify five as the discarded candidate and explain the seven-box result the story actually shows.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: intermediate result described as the outcome
- confidence: sure

## The atlas waste target uses a different area from the advertised fixed sheet
- where: src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)
- scenario: Run the seeded 320-sprite preset at its default 1024×1024. The boxes total 767,040 square pixels, so even placing all of them leaves at least 26.8% of that sheet empty. The under-3% target is measured against the bounding box of the placements in the story and test. Name that denominator in the preset's stress text so the target applies to the area it actually measures.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: occupied footprint and sheet area conflated
- confidence: sure

## The item-count helper counts hidden children that the packer never receives
- where: src/nuts/pack-scenarios/strategies.ts:54 (packItemCount)
- scenario: Give a shelf preset one visible child and one child declared with the supported hidden: true field. The public packItemCount helper returns two for the same preset whose packScenario has one item. The helper describes the number of items the preset packs into its root, so it should agree with that projection or explicitly expose a count of declared children.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: raw child count includes hidden entries
- confidence: sure

## Strategy overrides carry the outgoing strategy’s persisted state into the new layout
- where: src/nuts/pack-scenarios/strategies.ts:41 (withStrategy)
- scenario: Pass the repository’s FancyZones preset to withStrategy with 'shelf', then load it with presetToStore. The shelf root is initialized with the old floating-grid state, including the saved fz-edge and fz-code coordinates. A strategy swap through store.setStrategy clears outgoing state, and the generated shelf preset should likewise start with no floating-grid state.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: root mechanics spread retains strategy-owned state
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

<!-- done: 4 findings, files read: 14 -->
