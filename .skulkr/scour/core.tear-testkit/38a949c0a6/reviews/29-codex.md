## Concurrent tests capture each other's traces
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two Vitest concurrent tests capture store traces and suspend for asynchronous work. While both captures are open, a store write in the first test goes into the second test's buffer because the newest capture owns a module-global sink. Each test should see its own trace lines, or the helper should reject concurrent use explicitly.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: design
- cause: capture ownership is global across async test contexts
- confidence: sure

## A direct multi-pane seam publishes the first width before writing the second
- where: src/test-utils/dispatch-strategy-affordance.ts:48 (dispatchStrategyAffordance)
- scenario: Reuse the helper's two-pane seam fixture with two 100px panes and proposed widths 120px and 80px. A placement observer on the first pane reads 120px and 100px and can remove or reparent the second pane, causing its validated write to be skipped. One seam dispatch should commit both widths before either placement event can run.
- evidence: read
- severity: medium
- size: line
- cause: transactions are conditional on the proposal's atomic callback
- confidence: sure

## The packing contract lets bounded mode discard every box when one lacks a size
- where: src/test-utils/pack-contract.ts:245 (describePackContract)
- scenario: A bounded packer encounters a bare item and returns every input id in unplaced without laying out the valid ones. The bounded fixture with a bare item accepts this result, even for the order-preserving justified packer, because the empty list passes the prefix check. The other bounded fixtures have no bare item, and the mixed-validity size test runs only in default mode. The fixture should require the valid leading box that fits the bin to be placed.
- evidence: read
- severity: low
- size: line
- cause: bounded id accounting asserts no successful placement for mixed inputs
- confidence: sure

## Float transfer can commit a resize that was never checked against the pane's lock
- where: src/tear.ts:312 (floatNode)
- scenario: Float a resize-locked pane from a grid with placement.cell into a custom strategy whose pure place hook returns only x/y for an incoming pane with a cell, and a size for one without a cell. The first evaluation validates only x/y. moveNode clears the old grid cell before the metadata callback, so the second evaluation proposes size and patchPlacement applies it with force. The operation should reject the actual resize and roll back the move.
- evidence: read
- severity: medium
- size: function
- cause: the patch is recomputed after validation and then forced
- confidence: sure

## Cross-parent float placement omits the incoming pane's measured size
- where: src/tear.ts:389 (evaluateFloatPlacement)
- scenario: Use the public floatNode helper to move a content-sized pane from a mounted source host into a perspective Warp desktop with a viewport and no explicit size. The destination hook receives incoming hints but no natural measurement, so Warp's inversion uses the preferred hint or point-only fallback in place of the measured height. With a different measured height the requested corner is converted to the wrong underlying position.
- evidence: read
- severity: medium
- size: function
- cause: only destination residents and same-parent incumbents receive natural geometry
- confidence: sure

## A float without a viewport erases the viewport needed to transfer an existing slot
- where: src/tear.ts:324 (floatNode)
- scenario: In a headless store using the indexed-slot float strategy from the floating replacement test, float the first pane with a container size and then float a second pane into the same parent without one. Stack onto the first pane. The second float replaces lastFloat's viewport with undefined, prepareFloatSlot skips rebinding the first pane's slot, and the wrapper inherits a placement pointing to state that release removes.
- evidence: read
- severity: medium
- size: function
- cause: the optional viewport overwrites known geometry on every float
- confidence: sure

## Wrapping skips state-backed positions for implicitly floating panes
- where: src/tear.ts:627 (prepareFloatSlot)
- scenario: Extend the indexed-slot fixture's strategy to float every child, seed a position for each pane in initialState, and use an explicit slot override only for panes moved with floatNode. Stack onto an ordinary pane whose position lives in the seeded state. The strategy declares keys for explicit moves, so the wrapper path exits before asking release or reading the old rect. The original position stays behind or is removed by depart, and the new wrapper receives no position.
- evidence: read
- severity: medium
- size: function
- cause: declared placement keys are treated as proof that all floating panes have explicit placement
- confidence: sure

## Float geometry includes panes that the attached host filters out
- where: src/tear.ts:351 (projectFloatDestination)
- scenario: Mount a ContainerHost with includeChild excluding a visible auxiliary pane and install a float strategy whose initialState or place hook uses resident count to choose a slot. Float a tab into that parent without overriding items. The auxiliary pane counts toward the slot even though the host excludes it from layout, so the float lands in a different slot from the one implied by the visible layout.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: float host registration omits the host's child filter
- confidence: sure

## The packing contract masks input mutations in default and rotate mode
- where: src/test-utils/pack-contract.ts:104 (describePackContract)
- scenario: A packer sorts the caller's items array in place under rotate or changes a preferred size after computing the result. The rotate tests compare geometry with the untouched original fixture, and the determinism test gives every call a fresh copy, so both pass if the computed result is correct. A real layout caller gets back a changed input array or hints. Only the explicit sort tests verify that the passed fixture survives the call.
- evidence: read
- severity: low
- size: function
- cause: the copied inputs are discarded without checking the strategy left them intact
- confidence: sure

## A destination strategy swap during landing leaves the outgoing float hook cached
- where: src/tear.ts:321 (floatNode)
- scenario: An attached custom floating strategy switches its parent to strip from its land hook during a float. The hook is allowed to mutate within the move transaction. floatNode then saves the old floating strategy with a validity check captured from the new strip installation. After host teardown, wrap a pane in that parent. floatContext still returns the outgoing float hook and can run its slot or docking cleanup on the strip's state.
- evidence: read
- severity: medium
- size: function
- cause: the cache records the old strategy against the post-move installation
- confidence: sure

## Files read
src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 5 -->
