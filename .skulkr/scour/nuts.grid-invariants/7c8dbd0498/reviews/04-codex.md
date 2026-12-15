## runScenario accepts state that the target strategy cannot read
- where: src/nuts/invariants.ts:26 (runScenario)
- scenario: Use the explicit state: null call pattern exercised in src/nuts/index.test.ts with floatingStrategy() and one item with hints.preferredSize of 40 × 30. The call typechecks, the runner skips floating's initializer, and floating throws on state.inner. The state parameter should match the selected strategy's state type. A flat preset projected by presetScenario can likewise carry state from its original strategy when used with a different strategy.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts, README.md
- size: design
- cause: untyped persisted state with no strategy association
- confidence: sure

The listed `src/nuts/grid-scenarios.ts` is absent at the frozen commit. Commit `34e40666` split it into the `src/nuts/grid-scenarios/` directory.

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 1 findings, files read: 2 -->
