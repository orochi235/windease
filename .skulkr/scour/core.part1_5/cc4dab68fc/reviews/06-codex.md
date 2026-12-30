## Widening a strategy to the erased layout type bypasses the registration seed check
- where: src/layout-types.ts:222 (StrategyRegistryEntry)
- scenario: A custom strategy builder uses the README's `LayoutStrategyHooks<Ratios>` type for its result, with `layout({ state })` reading `state.ratio` and no seed. A host helper collects its heterogeneous strategies in a `Map<string, LayoutStrategy<unknown>>` before passing that map to the store. The builder result can be put in the map because the layout signature is a bivariant method, and the map then satisfies `StrategyRegistry` because a hook typed to take `unknown` can take `undefined`. The first layout passes `undefined` and throws. Registration is supposed to require a seed or a layout that handles the initial missing state. No mismatched seed is involved.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: bivariant hook methods erase required state before the registry checks it
- confidence: likely

## The affordance contract tells custom strategies to include panes whose positions merely shift
- where: src/layout-types.ts:348 (Affordance.affects)
- scenario: A custom strip strategy offers a seam that changes only the leading pane's width and shifts the next pane along the row at its existing width. Following the public comment, it includes both IDs because both rendered rects change. If the next pane has `lock.resize`, `ContainerHost` rejects the seam. The built-in strip's non-neighbor seam reports only the leading pane and permits the same gesture. The contract should tell custom strategies to report the panes whose extents the gesture affects, so a position-only shift does not turn a resize lock into a restriction on a sibling.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the public field describes all rect changes but dispatch uses it as the resize permission set
- confidence: sure

## Files read
src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 2 findings, files read: 5 -->
