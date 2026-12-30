## Registration accepts unseeded strategies whose optional hooks require state
- where: src/layout-types.ts:195 (UnseededHooks)
- scenario: Register a custom strategy whose layout ignores state and whose navigate method takes the normal navigation input with required `state: { ratios: number[] }` to choose its next pane. Method bivariance in the erased strategy allows it, and UnseededHooks omits navigate, so the registry accepts it without initialState. Navigating before the first state write supplies undefined and the override fails. The same unchecked state parameter occurs on canAccept, cellAt and dispatchAffordance.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional state hooks missing from contravariant registration checks
- confidence: sure

## A resize lock added after planning makes a saved keyboard dock throw
- where: src/move.ts:312 (applyMove)
- scenario: Float a sized tab above a stack configured with `tear: 'float'` and resolve a keyboard move onto one of that stack's tabs. Before applying the saved plan, set `{ resize: true }` on the floating pane. Its move and parent locks still pass applyMove's guards, but docking must restore the preferred size floatNode replaced. dockNode throws LockedError through applyDrop. The saved move should become inert when its live locks refuse it, as a fresh resolveMove does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dock refusal escapes the apply path
- confidence: sure

## An unpublished ancestor move can send a keyboard transfer in the opposite direction
- where: src/move.ts:210 (resolveMove)
- scenario: In a throttled store, show pane A in the middle root and group G containing pane B in the right root. Move G to the left root and press Shift+Right on A before publication. Published geometry still selects B on the right, and B still belongs to G with the same child order in both views. The immediate-parent checks pass, so the transfer puts A in G on the left in truth. Resolution should defer until the moved branch is published.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale geometry guard checks only immediate membership and order
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts

<!-- done: 3 findings, files read: 6 -->
