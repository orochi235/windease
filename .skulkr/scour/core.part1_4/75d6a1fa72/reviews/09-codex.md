## Registry entries can require state in a hook without supplying a seed
- where: src/layout-types.ts:189 (StrategyRegistryEntry)
- scenario: Define a custom strategy object using `satisfies LayoutStrategyHooks<{ count: number }>`. Give it a zero-argument layout that returns empty placements and a `command(state) { return { count: state.count + 1 }; }` method, and omit the seed. The layout satisfies the unseeded branch, and the command's method signature still accepts the narrower state type through method bivariance. The object can therefore be entered in the registry. On a fresh measured container, `host.command({ type: 'increment' })` passes undefined to the command and throws. Registration should require the seed when a registered hook needs concrete state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the unseeded branch checks only layout's state parameter
- confidence: likely

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
