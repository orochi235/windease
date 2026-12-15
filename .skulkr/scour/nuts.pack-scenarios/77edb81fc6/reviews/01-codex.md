## The one-over scenario describes a four-pixel overrun as one pixel
- where: src/nuts/pack-scenarios/pathological.ts:152 (PATHOLOGY_PRESETS)
- scenario: Select width-plus-gap-one-over → four 245px cards and three 8px gaps total 1004px in the 1000px viewport. The stress label claims a one-pixel boundary case, so the fixture would miss a packer incorrectly admitting a row one pixel over capacity.
- evidence: read
- severity: low
- fix: src/layout/pack.exotic.test.ts if the boundary assertion needs to change
- size: line
- cause: per-card increase treated as row increase
- confidence: sure

## ownStrategy promises a pack strategy for presets that use other layouts
- where: src/nuts/pack-scenarios/strategies.ts:24 (ownStrategy)
- scenario: Pass an Excel preset from the exported GRID_PRESETS corpus to the public ownStrategy helper → the result is "grid", although the declared return type allows only shelf, skyline, column and justified. Using that result to index a registry of the declared strategies returns undefined. The helper should reject an unsupported strategy or expose the narrower input requirement in its type.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unchecked strategy cast
- confidence: sure

## packItemCount misses children declared in mechanics
- where: src/nuts/pack-scenarios/strategies.ts:34 (packItemCount)
- scenario: Pass the Excel sheet preset whose root cells are in mechanics.children to the exported helper → it reports zero, while the merged root tree and a flat scenario for that root contain the cells. The count should include both root child sources supported by Preset.
- evidence: read
- severity: low
- fix:
- size: line
- cause: counts only data children
- confidence: sure

## The strategy override silently drops the bounded-bin behavior for justified rows
- where: src/nuts/pack-scenarios/strategies.ts:29 (withStrategy)
- scenario: Open TexturePacker’s 1024×1024 sheet and select Justified → the generated preset still says overflowMode is unplaced and rotate is true. Justified ignores both, lays out rows beyond the sheet height, and gives no indication that the selected strategy cannot honor those options. The override should expose or remove unsupported options so the generated preset describes the run.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticPack.stories.tsx if exposing unsupported options in the picker
- size: design
- cause: strategy override carries incompatible config
- confidence: sure

## The Unsplash preset bypasses the column-fit calculation it claims to exercise
- where: src/nuts/pack-scenarios/presets/feeds.ts:50 (unsplashGrid)
- scenario: Run Unsplash at its default width → cols: 3 forces three columns even if the automatic count has an off-by-one error at exactly 1296px. Reduce the story width to 1000px → the strategy still allocates three tracks, and the original 416px photos span two tracks, unlike the described reflow into fewer columns. The fixed-count fixture needs an accurate description, or a separate automatic-count case if the exact-fit boundary is the intended coverage.
- evidence: read
- severity: low
- fix: src/layout/pack.exotic.test.ts if adding automatic-count coverage
- size: line
- cause: fixed count bypasses responsive fit
- confidence: sure

## The Explorer preset cannot demonstrate wrapping file names
- where: src/nuts/pack-scenarios/presets/pages.ts:43 (explorerAt125)
- scenario: Open the Explorer at 125% story → every tile shows a short label such as "file 40", although the preset assigns different tile heights to simulate one to three lines of wrapped file names. The displayed content should include names of matching lengths so the extra rows of space correspond to visible text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uniform short labels paired with random line counts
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

<!-- done: 6 findings, files read: 12 -->
