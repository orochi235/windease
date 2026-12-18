## Switching packers carries options the destination ignores
- where: src/nuts/pack-scenarios/strategies.ts:34 (withStrategy)
- scenario: In Exotic / Pack, switch Pinterest from Column to Shelf. The generated Shelf preset still declares `columnWidth: 236` and `justify: 'center'`, which Shelf ignores and the container host reports as unknown config keys. The override should retain shared options such as `gap` and leave Column-specific options with Column.
- evidence: read
- severity: low
- size: function
- cause: strategy replacement reuses the entire source options bag
- confidence: sure

## The stb atlas ramp is 601st in source order
- where: src/nuts/pack-scenarios/presets/atlases.ts:30 (stbStripAmongTiles)
- scenario: This preset describes a full-width ramp as the 600th source texture. The splice at zero-based index 600 puts 600 tiles ahead of it, so the scenario and generated code put it 601st.
- evidence: read
- severity: low
- size: line
- cause: zero-based splice index used as a one-based ordinal
- confidence: sure

## The staircase fixture does not add a skyline segment for every item
- where: src/nuts/pack-scenarios/pathological.ts:217 (PATHOLOGY_PRESETS)
- scenario: After the 297px fourth box is placed, the skyline has five segments. The 296px fifth box starts at x=297 and covers the 3px remainder of the first box's outline along with part of the second box's span. Raising that interval replaces the 3px segment and leaves the total at five. The preset claims each item adds a segment and presents the case as a worst-case outline-growth benchmark, so it can pass without exercising the advertised growth.
- evidence: read
- severity: low
- size: function
- cause: descending widths do not prevent placements from consuming existing segments
- confidence: sure

## The power-of-two atlas attributes unavoidable empty space to the packer
- where: src/nuts/pack-scenarios/presets/atlases.ts:16 (texturePackerPow2)
- scenario: The 320 sprites from seed 2048 cover 767,040 square pixels. Even an exact rectangular tiling smaller than the 1024px square sheet is impossible. Every sprite edge is a multiple of 8px, so a hole-free rectangle needs side lengths in 8px units whose product is 11,985 and whose lengths are both at most 128. No such factor pair exists. The preset's claim that any waste comes from the packer misstates the baseline for the density comparison.
- evidence: read
- severity: low
- size: line
- cause: power-of-two input dimensions treated as sufficient for an exact tiling
- confidence: sure

## Pack item counts include children the scenario omits
- where: src/nuts/pack-scenarios/strategies.ts:39 (packItemCount)
- scenario: Hide one box in a derived packing preset with the supported `hidden: true` field. For example, hiding one of the 20 settings rows leaves 19 items in `packScenario(preset, 'shelf').items`, while `packItemCount(preset)` still reports 20. Its documented count of items packed should agree with the scenario, or the helper should explicitly describe a count of declarations.
- evidence: read
- severity: low
- size: function
- cause: raw child lengths counted before visibility is applied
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

<!-- done: 5 findings, files read: 12 -->
