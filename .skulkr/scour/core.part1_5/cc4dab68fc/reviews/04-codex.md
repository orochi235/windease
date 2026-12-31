## A registered strategy can seed a different state type than its layout consumes
- where: src/layout-types.ts:222 (StrategyRegistryEntry)
- scenario: Pass an inline custom strategy to StrategyRegistryProvider with initialState returning { sizes: [] } and layout explicitly typed to receive state: { ratios: number[] }. Both hooks typecheck against the seeded registry branch independently. The first layout of a fresh container receives the sizes object and throws on state.ratios.map. The registration should reject the mismatched hooks.
- evidence: read
- severity: medium
- fix: src/react/strategies.tsx, src/throttle/policy.ts
- size: design
- cause: state erased before the seed and consumers are checked together
- confidence: sure

## A seeded strategy can require an acceptance argument its callers may omit
- where: src/layout-types.ts:874 (LayoutStrategyHooks.canAccept)
- scenario: Implement a seeded LayoutStrategy whose canAccept method requires and destructures its third argument to read sourceId. The method type permits that declaration, but a headless caller using the documented canAccept(items, options) form can omit the argument even through the same LayoutStrategy type. The acceptance check then throws on destructuring. The hook type should require implementations to handle every form it permits callers to use.
- evidence: read
- severity: low
- fix:
- size: design
- cause: method parameter bivariance permits narrowing an optional argument
- confidence: sure

## Files read
src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
<!-- done: 2 findings, files read: 5 -->
