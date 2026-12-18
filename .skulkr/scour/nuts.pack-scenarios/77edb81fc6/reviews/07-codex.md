## Opening the pack story builds its test-only 10,000-thumbnail fixture
- where: src/nuts/pack-scenarios/pathological.ts:254 (HEAVY_PRESETS)
- scenario: Open Exotic / Pack at the default Pinterest preset → importing STORY_PRESETS evaluates the top-level tenThousand() call, allocating 10,000 preset children and their size hints even though the story excludes this fixture from the picker. The test-only corpus should be built when a test or another explicit heavy-preset consumer requests it.
- evidence: read
- severity: low
- fix: src/nuts/pack-scenarios/catalog.ts, src/nuts/pack-scenarios/index.ts, src/react/stories/ExoticPack.stories.tsx
- size: design
- cause: eager fixture construction on the story import path
- confidence: sure

## The ASCII atlas promises stability that its masonry override cannot deliver
- where: src/nuts/pack-scenarios/presets/glyphs.ts:46 (sdfGlyphAtlas)
- scenario: Select the ASCII glyph atlas with the column strategy, then narrow the last minimum-width glyph by one pixel using the existing glyph stability test's edit → earlier glyphs move because columns are derived from the new minimum width. The preset promises that a one-pixel edit will leave the atlas stable. The text should identify the limited shelf height-change guarantee and the masonry exception.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strategy-specific stability stated as a general invariant
- confidence: sure

## The Flickr preset describes a hard row-height band its photos cannot satisfy
- where: src/nuts/pack-scenarios/presets/justified.ts:14 (flickrJustified)
- scenario: Run the default Flickr preset with its 40 generated photos at 1060px → at least one nonfinal row is shorter than 240px. The comment at line 21 says the tolerance bounds rows to 240–400px, while the existing Flickr test explicitly expects positive shortfall and verifies that minRowHeight only reduces it. The source and comment should describe the band as a target for this corpus.
- evidence: read
- severity: low
- fix:
- size: line
- cause: soft row-break preference described as a bound
- confidence: sure

## Strategy overrides keep options that the selected strategy rejects as unknown
- where: src/nuts/pack-scenarios/strategies.ts:34 (withStrategy)
- scenario: Select Justified for the 20-foot pallet preset in Exotic / Pack → the generated preset still declares rotate: true, the host traces it as an unknown config key, and the layout never turns a pallet. The rendered and generated preset should retain the supported height bound while omitting the unsupported rotation option. Pinterest to Shelf has the same issue with columnWidth and justify.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strategy changed without reconciling its option bag
- confidence: sure

## Files read
src/nuts/pack-scenarios/catalog.ts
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
<!-- done: 4 findings, files read: 12 -->
