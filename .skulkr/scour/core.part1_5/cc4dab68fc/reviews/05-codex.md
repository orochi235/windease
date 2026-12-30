## Strategy typing accepts departure handlers that cannot handle every child ID
- where: src/layout-types.ts:845 (LayoutStrategyHooks.depart)
- scenario: A seeded strategy with ID type 'editor' | 'preview' can implement depart(id: 'editor' | 'preview', state) and dereference state.panes[id] in the handler. TypeScript accepts the narrower parameter because depart is declared as a method. Attach the strategy to a container with a third child such as 'search', persist the strategy state, then move 'search' out. ContainerHost passes 'search' to depart and the lookup is undefined. The strategy type should require the handler to accept any ItemId and narrow before the lookup, as the README's strategy-hook migration describes.
- evidence: read
- severity: medium
- fix: src/layout-types.ts
- size: design
- cause: bivariant method parameters
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
