## A stateful strategy cannot typecheck the documented rename reset
- where: src/layout-types.ts:829 (LayoutStrategyHooks.renameChild)
- scenario: A strategy with a concrete state such as `{ activeId: string }` wants to discard the old selection when a split replaces the active pane. Returning `{ state: undefined }` is the documented reset and the slot replacement checks for that explicit property, but `state?: TState` rejects it under the repo's exactOptionalPropertyTypes setting. Omitting the property instead preserves the old state.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: optional state type excludes an explicit reset
- confidence: sure

## Registry admission checks the layout's state requirement but misses other hooks
- where: src/layout-types.ts:189 (StrategyRegistryEntry)
- scenario: Register an inferred custom strategy with a layout that reads only `items` and a `command(state: { page: number })` method that advances `state.page`. The layout accepts the unseeded input and TypeScript's method bivariance accepts the narrower command through `LayoutStrategy<unknown>`, so registration typechecks without `initialState`. On a fresh container, `host.command({ type: 'next' })` passes undefined to the command and it throws. Registration should require a seed when any hook needs one.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unseeded registry variant narrows only layout
- confidence: likely

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 2 findings, files read: 5 -->
