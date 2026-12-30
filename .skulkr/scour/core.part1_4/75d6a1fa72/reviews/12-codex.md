## Unseeded strategies can register affordance hooks that require state
- where: src/layout-types.ts:195 (UnseededHooks)
- scenario: Register a custom strategy with a stateless layout, a click affordance, and a dispatchAffordance method whose context requires a state object holding a counter. TypeScript accepts the narrower method parameter through the erased registry type because dispatchAffordance is absent from the contravariant checks. The first click reaches the hook with undefined state and the counter read throws. Registration should require a seed or a hook that handles undefined.
- evidence: read
- severity: medium
- size: line
- cause: incomplete registry checks for state-consuming hooks
- confidence: sure

## A new resize lock can make a resolved keyboard dock throw
- where: src/move.ts:350 (applyMove)
- scenario: Tear a tab into a floating ancestor with an explicit size so the float records the tab's prior preferred size. Resolve a keyboard move back to a visible tab in its stack, then set lock.resize on the floating tab before applying the plan. The source, occupant and move locks still pass applyMove's checks. The dock tries to restore the old preferred size, and assertDockUnlocked throws LockedError through applyDrop. A plan that the new lock vetoes should leave the pane in place without throwing, as it does when a destination takes an accept lock.
- evidence: read
- severity: medium
- size: function
- cause: dock-specific lock refusal escapes commit
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts

<!-- done: 2 findings, files read: 6 -->
