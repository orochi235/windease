## The pack item count includes an inherited function for a valid root ID
- where: src/nuts/pack-scenarios/strategies.ts:42 (packItemCount)
- scenario: A preset declares one mechanical child under a root named `hasOwnProperty` and supplies `data: { children: {} }`. The counter returns 2 because the inherited `Object.prototype.hasOwnProperty` has length 1. The merged preset tree and flat pack scenario contain one child because `presetTree` only reads own entries from `data.children`.
- evidence: read
- severity: low
- size: line
- cause: inherited child-map lookup
- confidence: sure

## The staircase fixture stops adding one outline segment per item by its sixth placement
- where: src/nuts/pack-scenarios/pathological.ts:216 (PATHOLOGY_PRESETS, staircase-widths)
- scenario: In the supplied 1000px-wide fixture, the first three boxes raise spans `[0,300)`, `[300,599)` and `[599,897)`. The fourth and fifth split the first two spans at 297 and 596. The sixth box starts at 596 and ends at 891, covering the entire segment from 596 to 599 and part of the next one. The outline stays at six segments, so the story's stated invariant that every item adds a segment already fails on box six. The timing check can pass without establishing the growth the fixture claims to exercise.
- evidence: read
- severity: low
- size: function
- cause: width sequence can bridge previously created outline steps
- confidence: sure

## The ASCII atlas description promises a box for the space character
- where: src/nuts/pack-scenarios/presets/glyphs.ts:48 (sdfGlyphAtlas)
- scenario: The story says each printable ASCII character becomes a padded box. The generator starts at `!` (code point 33), so the story has 94 boxes and omits the printable space (code point 32). A texture atlas can skip space because it has no ink, but the description should say it covers printable non-space characters.
- evidence: read
- severity: low
- size: line
- cause: printable range described without its blank-glyph exception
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
