## The registry accepts a seed whose result cannot initialize the strategy
- where: src/layout-types.ts:222 (StrategyRegistryEntry)
- scenario: Register an inline custom strategy with an `initialState() {}` left empty and a `layout({ state }: { state: { ratios: number[] } })` method that reads `state.ratios`. The seeded registry arm accepts both methods because it checks the seed against an `unknown` return and the layout method against a bivariant parameter. On a fresh container, `strategyStateFor` hands layout the seed's `undefined` result, and reading `ratios` throws. Registration should reject the incompatible seed and state reader.
- evidence: read
- severity: medium
- fix: src/react/strategies.tsx
- size: design
- cause: seeded registry arm erases the relationship between the seed and its consumers
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
