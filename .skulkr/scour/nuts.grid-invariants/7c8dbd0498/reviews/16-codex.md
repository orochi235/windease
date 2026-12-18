## runScenario accepts saved state from an incompatible strategy
- where: src/nuts/invariants.ts:32 (runScenario)
- scenario: Set Launchpad's `lp-page` state to `{ page: 1 }`, as in `src/nuts/grid-scenarios/presets/index.test.ts`. Run `runScenario(floatingStrategy(), presetScenario(preset, 'lp-page'))` to compare layouts. The call typechecks, but the floating strategy receives the pager's state, skips initialization, and throws at `Object.hasOwn(at, id)` because the state has no `at` map. The call should require compatible state or let the new strategy initialize its own.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts, src/nuts/index.test.ts
- size: design
- cause: scenario state erases the strategy's state type
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 1 findings, files read: 2 -->
