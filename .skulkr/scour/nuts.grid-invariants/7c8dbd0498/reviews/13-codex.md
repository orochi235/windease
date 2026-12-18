## runScenario accepts saved state from a different strategy and can crash
- where: src/nuts/invariants.ts:30 (runScenario)
- scenario: In the README's custom-strategy workflow, run a grid fixture with one sized item through `floatingStrategy()`, supplying `pageStrategy(gridStrategy).initialState(items, options)` as the saved state. This call typechecks. The runner skips floating's initializer because the page state is defined, and floating then tries to look up the item in the missing `state.at` map. The direct call should reject mismatched saved state at compile time.
- evidence: read
- severity: medium
- fix: src/nuts/index.test.ts
- size: design
- cause: scenario state is unrelated to the strategy's state type
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 1 findings, files read: 2 -->
