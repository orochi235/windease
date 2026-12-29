## The van preset describes results the story does not show
- where: src/nuts/pack-scenarios/presets/cargo.ts:63 (vanLoad)
- scenario: Open Flat-pack van floor at its default width and compare Shelf with Skyline. The preset says shelf rows waste width that skyline fills and crosswise packing loads five, but both selectable packers place seven. The five-box result is from the internal greedy rotation pass, which the bounded packer discards in favor of the seven-box upright result. The displayed text should identify the discarded pass and describe what the packer comparison actually shows.
- evidence: read
- severity: low
- size: line
- cause: stress text omits the upright fallback and implies a shelf disadvantage at the preset size
- confidence: sure

## The fixed TexturePacker sheet cannot meet its advertised waste target
- where: src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)
- scenario: Pack all 320 seeded sprites in the preset's 1024×1024 power-of-two sheet. Their combined area is 767,040 px², leaving 26.85% of the sheet empty even when all fit. The advertised under-3% figure applies to the placed rectangles' bounding box used by the story and density check. The description should name that measurement so readers can distinguish it from waste on the fixed sheet.
- evidence: read
- severity: low
- size: line
- cause: density of the placement bounds described as utilization of the fixed sheet
- confidence: sure

## The justified override changes the physical size of cargo
- where: src/nuts/pack-scenarios/strategies.ts:38 (withStrategy)
- scenario: Select the 20ft EUR pallet preset and change the story's strategy to Justified. The override preserves the 235×590 bin limit, but justified interprets each 80×120 pallet as an aspect ratio and scales the footprints. For example a full row of three pallets gets a height of 117.5 and a width of about 78.33 per pallet. The result is presented as a load of standard pallets, where changing packers should only change positions and orientations. The same override allows texture atlas sprites to be resized.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticPack.stories.tsx, src/nuts/pack-scenarios/presets/cargo.ts, src/nuts/pack-scenarios/presets/atlases.ts
- size: design
- cause: strategy selection does not distinguish fixed footprints from resizable aspect ratios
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
