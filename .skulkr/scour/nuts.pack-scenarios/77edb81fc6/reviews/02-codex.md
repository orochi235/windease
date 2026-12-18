## The ASCII atlas helper omits a printable character promised by its contract
- where: src/nuts/pack-scenarios/presets/glyphs.ts:26 (asciiGlyphBoxes)
- scenario: asciiGlyphBoxes(32, 4, 95), the call used for the MSDF preset, produces 94 boxes starting at !. Its documented printable ASCII range starts with U+0020 SPACE, and advance already defines a space width. The corpus should include the space if it promises printable ASCII, or explicitly describe itself as visible ASCII if blank glyphs are excluded.
- evidence: read
- severity: low
- size: line
- cause: loop starts at U+0021
- confidence: sure

## The CJK atlas grows beyond its configured texture size
- where: src/nuts/pack-scenarios/presets/glyphs.ts:73 (cjkGlyphAtlas)
- scenario: Running the Troika preset with its own skyline strategy packs all 3,755 glyphs in scroll mode. With the 1px gap, each glyph consumes at least a 34×34 padded footprint. Their combined footprint exceeds even the 2049×2049 area that includes the trailing gap. The preset should model what happens when the 2048×2048 texture fills, or describe and size the target as a growing stress fixture.
- evidence: read
- severity: low
- size: line
- cause: texture atlas uses unbounded scroll mode
- confidence: sure

## Switching packers forwards configuration keys the destination rejects
- where: src/nuts/pack-scenarios/strategies.ts:35 (withStrategy)
- scenario: Select Shelf for the Pinterest story. The override still installs columnWidth and justify in the shelf container config. The shelf host diagnoses both as unknown and shelf ignores them. The active preset used for the code sample should contain supported options, including the shared 16px gap.
- evidence: read
- severity: low
- size: function
- cause: override copies the source strategy's config wholesale
- confidence: sure

## The pack item counter counts an inherited property as a child
- where: src/nuts/pack-scenarios/strategies.ts:42 (packItemCount)
- scenario: Give a pack preset root the valid id "constructor", one declared child container, and a plain data.children object containing entries for that child container alone. presetTree sees one direct child because "constructor" is not an own key of data.children. packItemCount reads Object.prototype.constructor.length and reports two direct children.
- evidence: read
- severity: low
- size: line
- cause: root data lookup lacks the own-property check used by presetTree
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
