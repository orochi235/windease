## An unseeded strategy can register a layout that dereferences missing state
- where: src/layout-types.ts:743 (LayoutStrategyHooks.layout)
- scenario: Declare a custom strategy as `LayoutStrategy<Ratios | undefined>` without a seed, but annotate its `layout` argument as `{ items: LayoutItem[]; state: Ratios }` and read `state.ratios` to size panes. The method signature permits the narrower parameter through TypeScript's method bivariance, and the resulting strategy type passes the unseeded registry check because it advertises that it accepts undefined. The first host layout then passes undefined and throws. The strategy declaration should reject the narrower callback. This occurs with no seed at all, so it is independent of whether the registry checks a seed's return type.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: bivariant hook parameters hide narrower implementations before registration
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
