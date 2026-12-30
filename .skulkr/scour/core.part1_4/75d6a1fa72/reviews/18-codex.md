## The registry accepts an unseeded affordance hook that requires concrete state
- where: src/layout-types.ts:195 (UnseededHooks)
- scenario: Register a custom strategy whose layout ignores state and emits a click affordance, with a dispatchAffordance method that takes the standard context narrowed to require `state: { count: number }` and reads `state.count`. Method bivariance lets it satisfy the erased strategy type, and the unseeded branch never checks this hook. Clicking the affordance before any state write passes undefined to the method and throws. Registration should reject the unseeded hook.
- evidence: read
- severity: medium
- size: design
- cause: affordance dispatch omitted from the contravariant state-hook checks
- confidence: sure

## A move resolved with the geometry's active drag loses that drag at apply time
- where: src/move.ts:292 (applyMove)
- scenario: Use the guide's resolveMove-then-applyMove call sequence with a GeometrySource that reports an active drag over an empty tray. The collapse policy expands the tray only for that drag and the host's last layout is at rest. resolveMove uses geometry.activeDrag to see the tray and returns a transfer plan. applyMove with the same explicit acceptance options falls back to the resting layout and refuses the still-valid plan. The geometry-only case in src/move.test.ts works around this by supplying the same drag reader again as an explicit apply option.
- evidence: read
- severity: low
- fix: src/guide/06-04-moving.stories.mdx
- size: design
- cause: drag source inferred during resolution but neither carried into application nor documented as a required apply option for this case
- confidence: sure

## Finding a keyboard reorder slot repeatedly scans pinned siblings
- where: src/move.ts:82 (reorderSlot)
- scenario: In a long strip with a large block of pinned panes, press or hold Shift+Arrow toward that block. Building the held-slot set calls getPinnedIndex for every pinned sibling, and each of those calls scans the same childOrder again. The lookup work is quadratic in a mostly pinned row and runs again during apply, even though each sibling's slot is already available from the traversal.
- evidence: read
- severity: low
- size: function
- cause: repeated indexOf for slots already known to the caller
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts

<!-- done: 3 findings, files read: 6 -->
