## Scenario state can reach a strategy with an incompatible shape
- where: src/nuts/invariants.ts:38 (runScenario)
- scenario: Take the Launchpad page-grid case and give it the saved state from page 1. Pass that case to runScenario with floatingStrategy() to try a replacement strategy as in the README. The page state typechecks, bypasses the floating strategy's initializer, and reaches savedPlacement with no at map, so Object.hasOwn throws on the first item. A scenario run should require state compatible with the strategy or seed the replacement strategy when switching.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: design
- cause: unchecked persisted state cast
- confidence: sure

## Scenario runs discard the pointer and preview from an existing layout input
- where: src/nuts/invariants.ts:39 (runScenario)
- scenario: Reuse the input from a host layout to check the same strategy with runScenario. The variable typechecks with pointer and preview present, but the runner rebuilds the input without either. A Warp swell pass configured with gain returns its static layout even while the supplied pointer is over the row, and a strategy that honors an insertion preview receives an ordinary layout request instead.
- evidence: read
- severity: low
- fix:
- size: function
- cause: layout input fields omitted when forwarding
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 2 findings, files read: 2 -->
