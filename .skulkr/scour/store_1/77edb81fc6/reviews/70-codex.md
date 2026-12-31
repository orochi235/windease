## Recent fallback skips the tab actually shown while a selection is hidden
- where: src/store/container.ts:70 (shownTab)
- scenario: With A, B, C in child order and fallback recent, start on A, select B, hide the background tab C, and call setActiveChild for C. The stack draws A while C is hidden. Show C and then hide it again. The store selects B as the recent fallback even though A was the last tab actually displayed before C. The selection write treats the hidden C as already shown, so it records B and never records the intermediate display of A.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: selection intent is recorded as a displayed tab
- confidence: sure

## A deferred tab selection can survive a move out and a non-selecting return
- where: src/store/container.ts:214 (selectPendingArrival)
- scenario: Use a stack with show set to dropped and a host that includes only visible children, as in the mounted-arrival tests. Move a mounted pane into the stack, which defers its selection. Move it out again before showing it. Turn off show, move the pane back, then turn show back on and show the pane. The original pending entry selects it even though the return did not request a selection. The old closure checks the stack installation and active selection, and selectArrival checks current residence, so neither detects the intervening departure.
- evidence: read
- severity: low
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: deferred selection follows the pane across separate visits
- confidence: sure

## Event snapshots drop the outgoing strategy context
- where: src/store/events.ts:315 (carryEventContext)
- scenario: Record container.strategyChanged through recordEvents, then switch a container from stack to strip. Calling beforeStrategyChange on the captured event returns undefined, although it returns the outgoing stack record for the live event. The snapshot helper copies the other event contexts but leaves out strategyOrigins.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing context map in the event copy
- confidence: sure

## Focusing the only tab drawn by a stack can open an empty raise transaction
- where: src/store/focus/focus.ts:85 (pendingRaises)
- scenario: Start without focus in an ordinary two-tab stack with raise set to focus and no activeId. Focus the first tab. The preliminary check sees a different child order and opens a raise pair, but raiseIn vetoes that order because it would show the second tab instead. A history listener bracketing raise records a focus-only operation as a raise. This needs neither a previous focus nor a blur listener.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preflight omits the visibility veto used by the raise
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 4 findings, files read: 6 -->
