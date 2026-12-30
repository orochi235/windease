## Strategy registration accepts a seed that its own layout cannot read
- where: src/layout-types.ts:201 (StrategyRegistryEntry)
- scenario: Register an inferred custom strategy whose `initialState()` returns `{ weights: [1] }` after renaming its state, while its existing `layout({ state })` method still takes `{ ratios: number[] }` and reads `state.ratios.length`. The seeded registry branch checks the return and parameter independently against `unknown` and accepts the narrower method parameter through bivariance. The first host layout reads the seed and throws. Registration should reject the mismatched strategy.
- evidence: read
- severity: medium
- fix: src/react/strategies.tsx, src/throttle/policy.ts
- size: design
- cause: state erased before checking hook compatibility
- confidence: likely

## An unseeded strategy can require state in its affordance handler
- where: src/layout-types.ts:195 (UnseededHooks)
- scenario: Register a stateless layout that shows a click control and declares a method `dispatchAffordance(ctx: { state: { count: number } })` which reads `ctx.state.count`. The unseeded registry branch omits this hook from its parameter checks, so the narrower method type is accepted. On the first click, ContainerHost passes undefined for the state and the handler throws. The registry should reject the required state parameter unless the host can supply it.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: missing parameter check for affordance dispatch
- confidence: likely

## A keyboard move can lose the drag context between resolution and application
- where: src/move.ts:292 (applyMove)
- scenario: Use the geometry branch of the collapse test in src/move.test.ts:147 and follow the core guide's `resolveMove` then `applyMove(store, plan)` pattern. The empty tray opens only for the drag reported by `geometry.activeDrag`. Resolution can target the tray, but applying immediately reads no drag source, falls back to the last layout drawn without the drag, and refuses the still-valid move. The test passes the same callback again under a different option to avoid that discrepancy.
- evidence: read
- severity: medium
- fix: src/move.test.ts
- size: design
- cause: implicit geometry drag reader is lost when building the plan
- confidence: sure

## An explicit keyboard transfer can put a pane inside a hidden destination
- where: src/move.ts:351 (applyMove)
- scenario: Use the occupant-free transfer form exercised by src/dnd/DragEngine.tear.test.ts:1730 for a pane and a destination stack. Hide the stack before applying the transfer. The membership and permission preflight passes because the stack still has container capability, and `reparentChecks` does not check the initial destination's visibility. The move commits and the pane disappears into the hidden stack. A keyboard drop should refuse that closed branch.
- evidence: read
- severity: medium
- fix: src/move.test.ts
- size: function
- cause: destination visibility is only checked through a plan occupant
- confidence: sure

## A keyboard move toward a fixed grid cell can commit without moving the pane on screen
- where: src/move.ts:239 (resolveMove)
- scenario: In a two-column grid, let the left pane flow and set the right pane's explicit cell to column 1. Focus the left pane and press Shift+Right. Resolution targets the right pane and verifies the trial's child-order index. Applying swaps the child order, but the grid reserves the right pane's cell before laying out the left pane, which stays in column 0. The key reports a successful move without taking the pane toward the target.
- evidence: read
- severity: low
- fix: src/move.test.ts
- size: design
- cause: keyboard settlement checks child order in a layout that gives explicit cells precedence
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts

<!-- done: 5 findings, files read: 6 -->
