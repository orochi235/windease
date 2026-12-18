## runScenario accepts saved state that the chosen strategy cannot read
- where: src/nuts/invariants.ts:30 (runScenario)
- scenario: Use the README's presetScenario → runScenario flow with the saved-state preset from src/nuts/preset.test.ts and the ratios strategy from src/layout-types.stateful.test.ts, whose layout indexes state.ratios. The preset supplies { positions: { a: { x: 5, y: 6 } } }. The call typechecks and skips the strategy's initializer, then throws when layout indexes the missing ratios. The call should require compatible state or explicit adaptation or removal of the preset state.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts, README.md
- size: design
- cause: scenario state is unknown and cast to the selected strategy's state type
- confidence: sure

## Overlap reports can identify two different pairs by the same string
- where: src/nuts/invariants.ts:72 (overlaps)
- scenario: Use path-like item IDs and overlapping same-depth rectangles for a/b and c. On another row, overlap a and b/c without crossing the first row. Both pairs are reported as a/b/c. The diagnostic should identify which two IDs collided in each pair.
- evidence: read
- severity: low
- size: design
- cause: raw IDs joined by an unescaped slash
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 2 findings, files read: 2 -->
