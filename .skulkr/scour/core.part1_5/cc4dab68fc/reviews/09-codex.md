## A seeded strategy can require canAccept context that the public signature lets callers omit
- where: src/layout-types.ts:874 (LayoutStrategyHooks.canAccept)
- scenario: Define a LayoutStrategy<{ limit: number }> with a valid initialState and a canAccept method whose third parameter is { state: { limit: number } }, then read context.state.limit. TypeScript accepts that method on the seeded strategy and accepts the two-argument strategy.canAccept?.(items, options) call shown by the concepts guide. The call throws when the method reads context, even though the public signature makes that argument optional.
- evidence: read
- severity: medium
- fix: src/layout-types.ts
- size: design
- cause: bivariant method parameters allow a required context behind an optional public parameter
- confidence: sure

## The depart contract omits the requirement for persisted state
- where: src/layout-types.ts:845 (LayoutStrategyHooks.depart)
- scenario: Attach a host for a seeded strategy whose depart hook uses DepartureLayout to compute the remaining children's extents from the pre-move row. Move a child out before any gesture persists strategy state. The host has already been able to lay out the row from initialState, but departureLayout and depart both return early on undefined persisted state, so the documented synchronous departure notification never runs and the strategy cannot preserve those extents.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: departure hooks gate on persisted state rather than the state used for layout
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 2 findings, files read: 5 -->
