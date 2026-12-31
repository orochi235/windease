## Registry accepts a seed that returns undefined for a layout requiring state
- where: src/layout-types.ts:222 (StrategyRegistryEntry)
- scenario: Register a custom strategy with an inferred object containing `initialState: () => undefined` and `layout({ state }: { state: { ratios: number[] } })` that reads `state.ratios`. The seeded branch accepts the object because it only requires the seed function to exist, its return type is erased to `unknown`, and the layout method's parameter is bivariant. On a fresh container the host calls the seed and passes its undefined result to layout, which throws. Registration should reject a seed that cannot supply the state its hooks require.
- evidence: read
- severity: medium
- fix: src/react/strategies.tsx
- size: design
- cause: registry erases the seed result independently of hook parameters
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
