## runScenario accepts saved state that its strategy cannot consume
- where: src/nuts/invariants.ts:32 (runScenario)
- scenario: A caller following the README's custom-strategy example supplies a scenario saved by a previous strategy with object state to a strategy whose state is a number and whose layout calls `state.toFixed()`. The call typechecks, skips the numeric initializer, and throws when layout receives the old object. The runner should require compatible state or require the caller to clear or validate the saved state before passing the scenario to a different strategy.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts, README.md
- size: design
- cause: scenario state is erased to unknown and cast to the selected strategy's state type
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 1 findings, files read: 2 -->
