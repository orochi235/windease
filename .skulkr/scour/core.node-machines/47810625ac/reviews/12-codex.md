## Pixel-ratio observation reads the browser window from core
- where: src/pixel-ratio.ts:21 (observePixelRatio)
- scenario: A host imports the public observer and subscribes for canvas backing-store updates. The core module reads window.devicePixelRatio and calls window.matchMedia directly on browser hosts, and the same subscription on a headless host silently skips the initial report. Browser reads and media-query subscription belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/index.ts
- size: function
- cause: DOM observer lives in a core module
- confidence: sure

## Shift-arrow rearranges siblings inside an accept- or drag-out-locked container
- where: src/move.ts:103 (resolveMove), src/move.ts:162 (applyMove)
- scenario: Focus the first of two visible siblings and set their parent's lock to `{ dragOut: true }` or `{ accept: true }`. Shift-right still swaps them because the reorder branches check move and arrange only. The keyboard-move changelog promises silent refusal for either container lock, and the pointer path checks both even on a same-parent drop.
- evidence: read
- severity: medium
- size: function
- cause: reorder branches omit container permission checks
- confidence: sure

## A deferred keyboard transfer still takes a slot after the target pane is hidden
- where: src/move.ts:178 (applyMove)
- scenario: Resolve a Shift-right transfer onto pane C in another container and let the host show its destination before applying the plan. Hide C while the preview is up. Hiding leaves C at the same childOrder index, so applyMove still transfers into the old slot although C is no longer a visible navigation target. The saved move should become inert when the previewed destination disappears.
- evidence: read
- severity: medium
- size: function
- cause: saved destination validation checks order and pins only
- confidence: sure

## Updating a Date used as a whole strategy config turns it into an empty object
- where: src/same-config.ts:5 (isRecord)
- scenario: A custom date-based strategy uses a Date as its config value, allowed by the public config type. Initialize it with Monday and update it to Tuesday through updateContainerConfig or a changed preset prop. Both Dates pass the bag guard, so the update merges enumerable keys and writes an empty ordinary object instead of Tuesday. Nested date values already have explicit value comparison.
- evidence: read
- severity: low
- fix: src/store/container.ts, src/reconcile.ts
- size: function
- cause: merge-patch record guard includes Date instances
- confidence: sure

## A strategy can require state while leaving the host with no way to initialize it
- where: src/layout-types.ts:537 (LayoutStrategy.initialState)
- scenario: Declare a custom `LayoutStrategy<{ page: number }>` whose layout reads `state.page`, then register it on a fresh container and omit initialState. The strategy and container both typecheck. The host passes undefined on the first layout and the access throws. The contract should require seeding for that state type or make uninitialized state explicit to the layout callback.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/container-host/strategy-calls.ts
- size: design
- cause: optional state initializer paired with a required state value
- confidence: sure

## A dormant layout strategy can veto a keyboard transfer into a CSS-flow zone
- where: src/move.ts:125 (resolveMove), src/move.ts:195 (applyMove)
- scenario: Switch a strip with `maxItems: 1` to `hints.render: 'flow'` while retaining its registered strategy and one child. CSS can lay out another pane, and the flow zone still has measured arrow geometry. Shift-arrow into that zone is refused because the acceptance check still calls the strip's capacity hook. Flow is documented to run no strategy.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: strategy lookup for acceptance ignores flow rendering mode
- confidence: sure

## A keyboard transfer plan reports the pre-prune slot when it empties a nested group
- where: src/move.ts:52 (transferSlot), src/move.ts:124 (resolveMove)
- scenario: A root has children `[G, C]`. G has autoPrune enabled and its only child A is focused. Shift-right targets C, so the transfer plan reports `at: 1`. Applying it inserts A ahead of C and removes the now-empty G, leaving `[A, C]` with A at index 0. A host using the public plan for a destination preview needs the settled slot, in addition to the insertion index used for the commit.
- evidence: read
- severity: low
- size: design
- cause: insertion index is exposed as the landing index before departure settles
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 7 findings, files read: 12 -->
