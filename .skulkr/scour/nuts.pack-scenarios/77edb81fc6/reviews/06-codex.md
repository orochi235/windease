## The CJK atlas grows past its texture dimensions
- where: src/nuts/pack-scenarios/presets/glyphs.ts:73 (cjkGlyphAtlas)
- scenario: Run the preset's skyline strategy at 2048×2048. The 3,755 glyphs are each at least 33×33px and reserve a 1px gap, so the sheet fits at most 60×60 minimum-size footprints, even allowing a trailing gap beyond the sheet. The preset uses scroll overflow and places glyphs beyond the bottom of the atlas. A fixed texture sheet should leave glyphs that do not fit unplaced, or the preset should explicitly describe a growing atlas.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: missing fixed-bin overflow setting
- confidence: sure

## The mobile newspaper preset overstates how many modules are too wide
- where: src/nuts/pack-scenarios/presets/pages.ts:27 (newspaperMobile)
- scenario: Open the preset at its default 375px width. Only six of the thirteen modules exceed 375px. Weather and crossword share a row at 372px including their gutter. The stress text shown with the story says most modules are wider than the viewport and should instead describe the six oversized modules.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: stress text disagrees with fixture widths
- confidence: sure

## The Flickr preset describes a hard row-height band that its own photos cannot satisfy
- where: src/nuts/pack-scenarios/presets/justified.ts:21 (flickrJustified)
- scenario: Use the default 40 photos at 1060px. The preset comment says the config bounds rows to 240–400px, but the existing fixture test in src/layout/pack.exotic.test.ts asserts a positive shortfall below 240px. The strategy treats the band as a preference and this preset should describe it that way.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: a best-effort preference described as a hard bound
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

<!-- done: 3 findings, files read: 12 -->
