## Strategy overrides carry the outgoing strategy's state into the new scenario
- where: src/nuts/pack-scenarios/strategies.ts:41 (withStrategy)
- scenario: Pass a valid preset whose root has saved strategy state, such as a desktop with a pager's selected page, to the exported packScenario(preset, 'shelf'). withStrategy changes the root strategy and filters its config but copies mechanics.state. presetScenario then returns the outgoing strategy's state as the shelf scenario's state even though the built-in packers have void state. Store.setStrategy drops outgoing state when making the same strategy change.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shallow copy preserves strategy-owned state
- confidence: sure

## The van story describes a shelf disadvantage its preset does not demonstrate
- where: src/nuts/pack-scenarios/presets/cargo.ts:62 (vanLoad)
- scenario: Open flat-pack-van-floor at its default width and compare Shelf with Skyline. The preset's stress text says shelf wastes space the skyline fills and describes a five-box turned outcome. The story's browser test expects both strategies to load seven, and the skyline test expects all seven to remain upright. The five-box result belongs to a candidate the packer rejects. The scenario should describe the visible seven-box result and identify the five-box case as the discarded candidate.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stress text describes the discarded rotation pass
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

<!-- done: 2 findings, files read: 14 -->
