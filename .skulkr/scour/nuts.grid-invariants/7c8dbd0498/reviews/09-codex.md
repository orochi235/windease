## runScenario accepts state from an incompatible strategy
- where: src/nuts/invariants.ts:32 (runScenario)
- scenario: Pass `floatingStrategy()` a fixture containing one item with `hints.preferredSize: { w: 100, h: 80 }` and numeric state `0` carried over from a strategy that stores a selection index. The call typechecks. The runner bypasses initialization, casts the number to the floating state type, and the floating layout tries to look the item's ID up in `state.at`, which is undefined. The runner should require state compatible with the selected strategy.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts, src/nuts/index.test.ts
- size: design
- cause: scenario state is typed independently of the strategy and cast without checking
- confidence: sure

## runScenario widens a strategy's placement IDs to arbitrary strings
- where: src/nuts/invariants.ts:33 (runScenario)
- scenario: A custom strategy returns placements keyed by branded `NodeId` and a caller runs it with a fixture. The returned keys are typed as `string`, so passing a key to `store.truth.getNode` requires rebranding it. The same widening lets the caller insert arbitrary strings into the strategy's returned placement map. The runner returns that map directly and should preserve its key type.
- evidence: read
- severity: low
- fix: src/nuts/index.test.ts
- size: line
- cause: fixed string ID parameter on the runner signature
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 2 findings, files read: 2 -->
