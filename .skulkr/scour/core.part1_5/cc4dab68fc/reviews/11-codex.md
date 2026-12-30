## A typed strategy can erase an unseeded command hook’s state requirement before registration
- where: src/layout-types.ts:811 (LayoutStrategyHooks.command)
- scenario: A custom strategy declares `const strategy: LayoutStrategy<Ratios | undefined> = { name: 'ratio', layout, command(state: Ratios) { return { ratios: state.ratios.slice(1) }; } }`, with a layout that handles the uninitialized state. The method declaration permits the narrower command parameter, and the variable exposes the wider parameter to the registry's contravariant check at line 222. With no seed or stored state, the first `ContainerHost.command` call dereferences undefined. The type should reject the narrower hook when the strategy is declared.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: method parameter bivariance before registry checking
- confidence: sure

## The depart hook contract omits the persisted-state prerequisite
- where: src/layout-types.ts:845 (LayoutStrategyHooks.depart)
- scenario: A custom strategy seeds state from its row and provides a depart hook to persist a revised state when a pane leaves. Move a pane out after the host has laid out the row but before anything has persisted container state. The contract says the hook runs synchronously while a host is attached, but the host exits on undefined stored state without calling the hook or evaluating the seed. The contract should state when a departure is skipped.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undocumented stored-state guard
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 2 findings, files read: 5 -->
