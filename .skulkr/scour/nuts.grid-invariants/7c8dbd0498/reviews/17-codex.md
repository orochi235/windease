## runScenario accepts explicit state that the supplied strategy cannot consume
- where: src/nuts/invariants.ts:30 (runScenario)
- scenario: Run `floatingStrategy()` on one item with `hints.preferredSize: { w: 40, h: 30 }`, a 200×100 container, empty options, and `state: {}`. The call typechecks because the scenario state is `unknown`. The runner skips initialization and casts the object to the strategy's state type. Floating layout then throws in `savedPlacement` when `Object.hasOwn` receives the missing `at` map. The runner should require an explicit state that matches the strategy, or let the caller omit it to initialize the strategy.
- evidence: read
- severity: medium
- fix: src/nuts/index.test.ts
- size: design
- cause: unchecked cast of scenario state
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 1 findings, files read: 2 -->
