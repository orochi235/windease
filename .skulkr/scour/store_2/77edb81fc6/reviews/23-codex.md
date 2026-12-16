## Destroying a rehome destination during binding teardown can destroy the panes it was supposed to receive
- where: src/store/lifecycle.ts:219 (unregisterNode)
- scenario: A JSX container with rehome has a JSX-owned child and a dynamically added pane. A listener on the owned child's unregistration destroys the rehome destination through its lifecycle machine. The destination passed preflight, but the post-removal check skips the transfer and falls through to cascade destruction of the dynamic pane. The rehome operation should preserve that pane when the destination becomes unusable after teardown has started.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: irreversible removal precedes the last destination check
- confidence: sure

## An inter-parent move can overwrite a tab chosen by a claiming listener
- where: src/store/move/move-node.ts:133 (moveOne), src/store/move/move-nodes.ts:200 (moveNodes)
- scenario: Move a visible pane into a stack with show set to dropped. A node.transitioned listener responds to claiming by selecting an existing tab with setActiveChild. Both move paths capture the destination's selection after that listener runs, so the subsequent arrival selects the arriving pane. Selection during node.moved is preserved for the same operation, and the same-parent stack path captures the selection before emitting reorder or placement events.
- evidence: read
- severity: medium
- size: function
- cause: destination selection guard captured after claiming notifications
- confidence: sure

## A lock installed during release does not stop a pane from crossing parents
- where: src/store/move/move-node.ts:92 (moveOne), src/store/move/move-nodes.ts:93 (moveNodes)
- scenario: A transit releasing listener sets the destination's accept lock while the pane still belongs to its original parent. A lock set in transaction.begin refuses the move, but the release callback checks only the destination's lifecycle and container capability, so the pane lands in the now-locked destination. This also applies to a new move or dragOut lock.
- evidence: read
- severity: medium
- size: function
- cause: post-release validation omits move permissions
- confidence: sure

## A successor's raise can steal focus from the pane that just reopened
- where: src/store/focus/succession.ts:116 (succeedFocus)
- scenario: In a visible strip with raise set to focus, focus A, then set child order to A, B, C. On the successor's raise transaction.begin, show A again. Hiding A still focuses B and emits focus.successor for a hidden departure, even though A is visible and eligible again. Reopening A in the preceding blur notification already restores its focus and suppresses the handoff.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: function
- cause: departure is rechecked after blur but never at the successor's focus commit
- confidence: sure

## Removing a tab synchronously as it hides loses the stack's configured fallback
- where: src/store/lifecycle.ts:115 (registerSnapshotNode), src/store/lifecycle.ts:362 (unregisterSubtree)
- scenario: A stack has visible tabs A, B, C in that order, activeId B, and fallback next. A lifecycle transition listener unregisters B when B becomes hidden. The unregister path sees an already-hidden B and skips fallback. The original hide observer then sees B gone and also skips fallback. The stack displays A through its default instead of selecting C as configured.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: the previous visible state is unavailable to nested removal
- confidence: sure

## Splitting an active tab with an inactive tab can leave the resulting split offscreen
- where: src/store/lifecycle.ts:285 (registerVisibleWrapper)
- scenario: In a stack with tabs ordered B, A, C, activeId A, fallback next, and show dropped, call splitInto to split A onto B with edge end. B and then A leave for the new wrapper at B's slot. The old stack's fallback selects C when A leaves, and the wrapper's deferred arrival interprets that internal selection as a reason to skip activation. The resulting split stays behind C despite the stack's arrival policy.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: the deferred arrival conflates internal fallback with an observer's selection
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts

<!-- done: 6 findings, files read: 7 -->
