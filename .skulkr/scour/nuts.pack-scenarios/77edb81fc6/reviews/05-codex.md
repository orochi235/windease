## Switching packing strategies leaves unsupported options in the active preset
- where: src/nuts/pack-scenarios/strategies.ts:35 (withStrategy)
- scenario: In Exotic / Pack, select Pinterest and override its strategy with Shelf. The returned Shelf preset still declares `columnWidth: 236` and `justify: 'center'`, so the container's config checker reports unknown Shelf options and the generated preset includes settings Shelf ignores. Keep supported settings such as the 16px gap when switching, and omit options the selected strategy cannot use.
- evidence: read
- severity: low
- size: function
- cause: strategy override copies the old strategy's entire config
- confidence: sure

## The staircase fixture stops adding one skyline segment per item at its fifth box
- where: src/nuts/pack-scenarios/pathological.ts:222 (PATHOLOGY_PRESETS)
- scenario: At the default 1000px width, the first four boxes leave skyline heights 5, 1, 2, 3, 0 with boundaries at 297, 300, 599 and 897. The fifth box (296×5) takes x=297 at y=2 and replaces the boundary at x=300 with one at x=593. The segment count stays at five, so the fixture already fails to exercise the per-item outline growth its stress text promises and the staircase timing test relies on.
- evidence: read
- severity: low
- size: function
- cause: stepped widths and cyclic heights overwrite existing skyline segments
- confidence: sure

## Importing the story catalog builds the test-only 10,000-thumbnail fixture
- where: src/nuts/pack-scenarios/pathological.ts:254 (HEAVY_PRESETS)
- scenario: Open Exotic / Pack on its default Pinterest scenario. Loading `STORY_PRESETS` evaluates the shared pathology module and calls `tenThousand()`, creating 10,000 boxes and 10,000 preset child records before the story picks Pinterest. No story can select that fixture, so loading the story should skip building it.
- evidence: read
- severity: low
- fix: src/nuts/pack-scenarios/catalog.ts, src/nuts/pack-scenarios/index.ts, src/react/stories/ExoticPack.stories.tsx
- size: design
- cause: eager construction on the story catalog's import path
- confidence: sure

## The ASCII glyph fixture claims to cover the space character but omits it
- where: src/nuts/pack-scenarios/presets/glyphs.ts:26 (asciiGlyphBoxes)
- scenario: The shipped call `asciiGlyphBoxes(32, 4, 95)` starts at U+0021 and yields 94 boxes. Its preset says each printable ASCII character becomes a box, which includes U+0020. If the fixture models only glyphs with ink, the preset and helper should state that space has advance but no atlas rectangle.
- evidence: read
- severity: low
- size: line
- cause: documented character set includes a character excluded by the generator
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
