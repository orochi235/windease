## Registry accepts a seed that cannot initialize its strategy
- where: src/layout-types.ts:189 (StrategyRegistryEntry)
- scenario: Register `{ name: 'ratio', layout: ratioStrategy.layout, initialState: () => ({}) }` using the layout from the repository's typed ratio strategy in `src/layout-types.stateful.test.ts`. The registry accepts the object because the required seed returns `unknown` and the layout method is bivariant. On a fresh container with a visible child, the host passes that empty object as state and the layout throws when indexing `state.ratios`. Registration should reject the seed and layout mismatch.
- evidence: read
- severity: medium
- size: design
- cause: registration erases the relationship between seed and layout state
- confidence: sure

## Registry permits state-dependent commands on an unseeded strategy
- where: src/layout-types.ts:194 (StrategyRegistryEntry)
- scenario: Register a strategy with a layout that ignores state and a method `command(state: { page: number }) { return { page: state.page + 1 }; }`, with no seed. The unseeded branch checks only layout against an undefined-state call, and the command method is bivariant. Call `host.command({ type: 'next' })` on a fresh measured container. The host passes undefined to the registered command and it throws when reading `page`. Registration should require a seed or require the command to accept unseeded state.
- evidence: read
- severity: medium
- size: design
- cause: unseeded registration checks only the layout callback
- confidence: sure

## Typed rename hooks cannot return the documented state reset
- where: src/layout-types.ts:830 (LayoutStrategyHooks.renameChild)
- scenario: A custom `LayoutStrategy<{ active: string }>` with an initial seed wants to discard its state when a split replaces its active child. Returning `{ state: undefined }` is the documented way to reseed after the split, and the replacement code distinguishes explicit undefined from omission. With the repository's exact optional property types, the return type rejects that value, while returning `{}` leaves the old state in place.
- evidence: read
- severity: low
- size: line
- cause: optional state does not explicitly include undefined
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 3 findings, files read: 5 -->
