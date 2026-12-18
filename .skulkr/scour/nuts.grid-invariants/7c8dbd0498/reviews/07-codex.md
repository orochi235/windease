## runScenario accepts state that the strategy cannot read
- where: src/nuts/invariants.ts:30 (runScenario)
- scenario: Following the README's pattern for testing a custom strategy, pass a scenario with state { selected: 'a' } to a strategy whose layout reads state.selectedId.toUpperCase() and whose initialState supplies selectedId. The call typechecks. The explicit state bypasses initialization and layout throws. The typed runner should require explicit state compatible with the strategy.
- evidence: read
- severity: low
- fix: src/nuts/invariants.ts
- size: design
- cause: unchecked cast from scenario state to strategy state
- confidence: sure

## Overlap reports can identify two distinct pairs by the same string
- where: src/nuts/invariants.ts:72 (overlaps)
- scenario: A custom layout places "left" and "group/right" at one position and places "left/group" and "right" together at a separate position on the same layer. Each collision is reported as "left/group/right". The caller cannot tell from the diagnostics which IDs form either pair.
- evidence: read
- severity: low
- fix: src/nuts/invariants.ts
- size: design
- cause: unescaped separator in pair identifiers
- confidence: sure

<!-- src/nuts/grid-scenarios.ts is absent at the frozen commit. The directory entry point was consulted to verify the barrel imports. -->

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 2 findings, files read: 2 -->
