## A registry entry can seed a different state type from the one its layout requires
- where: src/layout-types.ts:222 (StrategyRegistryEntry)
- scenario: Register a custom ratio strategy directly in the strategy map with an `initialState` that returns `{}` and a `layout` that takes `{ state: { ratios: number[] } }` and reads `state.ratios.length`. The registration type accepts both methods. On the first layout the host passes the empty object from the seed and the layout throws. The declaration should reject a seed that cannot supply the state its hooks require.
- evidence: read
- severity: medium
- fix: src/react/strategies.tsx
- size: design
- cause: seed and hook state independently erased to unknown
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
