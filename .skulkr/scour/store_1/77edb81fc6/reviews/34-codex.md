## Stack fallback ignores the visible tab when the configured active ID is stale
- where: src/store/fallback.ts:12 (stackFallback)
- scenario: A stack with tabs A, B and C starts with activeId A and no fallback. Remove A, then enable fallback 'prev'. The stack shows B through its first-visible fallback. Hiding B should select C and keep C selected when B is shown again. Instead the departure path keeps stale activeId A, so showing B again takes the body back from C.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: configured ID mistaken for effective selection
- confidence: sure

## A state write can cross a synchronous strategy round trip
- where: src/store/container.ts:168 (setContainerState)
- scenario: Change a container with state from strategy A to B. A strategyChanged listener sets B's state, which first reports A's pending state reset. In that reset listener, switch B to C and back to B. The outer state setter still writes the payload into the new B installation because the string and removal token match. A strategy switch should discard writes started against the previous installation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strategy identity check misses intervening swaps
- confidence: sure

## Focus succession projects the wrong tab when an active group auto-prunes
- where: src/store/lifecycle.ts:293 (unregisterSubtree)
- scenario: A stack has visible children A, B, G and C in that order, with activeId G and fallback 'prev'. G is an autoPrune container whose only child is focused. Unregister that child. The succession pass excludes G and sees A as the first available tab while the stack still names G. When G is pruned, the stack applies its fallback and shows B. Focus remains on A, which is now withheld.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts, src/focus/strategy-visibility.ts
- size: design
- cause: departure projection omits the ancestor stack's fallback
- confidence: sure

## Destroying a provisional wrapper in its show event leaves the wrapper registered
- where: src/store/lifecycle.ts:218 (registerVisibleWrapper)
- scenario: During splitInto or stackNodes, a node.transitioned listener rejects the new wrapper by sending its lifecycle 'destroy' when it becomes visible. The survival check already ran before showNode. The operation reaches the wrapper move and throws because the destination is destroyed, leaving the wrapper record and its slot behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: survival checked only before the show callback
- confidence: sure

## A rejected wrapper can discard the destination stack's selected tab
- where: src/store/lifecycle.ts:207 (registerVisibleWrapper)
- scenario: In an existing stack with tabs A, B and C, activeId C and show 'dropped', split B with another pane. A node.registered listener rejects the provisional wrapper by sending its lifecycle 'destroy', as in the wrapper rejection tests. Registration has already changed activeId to the wrapper. With no fallback policy, removing the rejected wrapper leaves its stale ID and the stack now displays A instead of the previously selected C even though neither pane moved.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: provisional registration activates the wrapper before it survives
- confidence: sure

## Focus-triggered raising can hide the pane just focused
- where: src/store/focus/focus.ts:110 (raiseIn)
- scenario: A strip with maxItems 1 and raise 'focus' has two unpinned visible children. Focus its currently rendered first child via focusNode. Raising moves that child to the end, so the strip renders the other child while focusedId still names the withheld pane. This path skips the projected visibility check already applied when succession raises a pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected visibility checked only for successor focus
- confidence: sure

## Starting a transaction from an end listener can merge two undo steps
- where: src/store/core.ts:238 (transact)
- scenario: Register an end listener that starts a second labeled transaction, then attach history with the transaction.begin/end subscriptions used in src/snapshot.test.ts. The store lowers its depth before delivering the first end event. The history listeners see begin(first), begin(second), end(second), end(first). History commits only at depth zero, so undo skips the state between the two independently labeled changes. With the listeners registered in the opposite order, the same actions produce two steps.
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: design
- cause: a new transaction interleaves with delivery of the preceding end
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts

<!-- done: 7 findings, files read: 8 -->
