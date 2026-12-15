## A reset listener can make an in-flight state write cross strategy generations
- where: src/store/container.ts:168 (setContainerState)
- scenario: Give strategy A some state, switch to B, and have a strategy-change listener initialize B's state. That write first emits A's pending state reset. If a reset listener switches B to C and back to B and initializes the new B, the first write resumes and overwrites the new B's state. A write started against the earlier B should leave the replacement strategy's state alone.
- evidence: read
- severity: medium
- size: function
- cause: compares strategy names and container installation identity, although changing strategies does not change that identity
- confidence: sure

## A registration listener can suppress the event for a tab activation
- where: src/store/container.ts:90 (stageContainerConfig)
- scenario: Register B into an existing stack with show: 'dropped' and A active. The store stages activeId B before node.registered. A registration listener changes headerSize, producing a fresh config object. The header event has B as active on both sides and the original A-to-B event is discarded because its config object is no longer current. An observer tracking selection changes never sees the activation.
- evidence: read
- severity: medium
- size: function
- cause: deferred config event is invalidated by any new config identity
- confidence: sure

## A focus transaction can deliver a pane's refocus before its queued blur
- where: src/store/core.ts:224 (transact)
- scenario: In a desktop with raise-on-focus, put A before B, focus A without raising (for example via a raw focus send), then send focus to B's machine. B's focus event is delivered ahead of A's queued blur. If a listener responds to B gaining focus by calling focusNode(A), the nested raise transaction drains a new queue and sends A's blurred-to-focused event before the old focused-to-blurred event. A's last reported state is blurred despite A holding focus.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: outermost transactions replace the focus queue while it is being drained
- confidence: sure

## Stack fallback overlooks the displayed tab when the configured ID is stale
- where: src/store/fallback.ts:12 (stackFallback)
- scenario: A stack has visible tabs A, B, C in that order. Set activeId to A and hide A with no fallback configured. The stack displays B. Enable fallback: 'next' and hide B. The stack shows C temporarily but leaves activeId at A. Showing A again steals the tab selection from C. B was the active tab when it left and the fallback should have selected C.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/move/move-nodes.ts
- size: function
- cause: departure checks use the configured ID in place of the effective visible selection
- confidence: sure

## Losing the chosen successor at transaction begin can strand focus
- where: src/store/focus/succession.ts:102 (succeedFocus)
- scenario: A is focused in a raise-on-focus strip ordered A, B, C. Hide A. The built-in chooses B and opens a raise transaction because B can move past C. If a transaction.begin listener synchronously hides B, focusInner correctly rejects B but succeedFocus reports null without trying C, which remains visible and focusable.
- evidence: read
- severity: medium
- size: function
- cause: candidate validity is checked before focusNode but succession is not retried if that call declines
- confidence: sure

## A wrapper destroyed from its show event survives a failed stack operation
- where: src/store/lifecycle.ts:218 (registerVisibleWrapper)
- scenario: Stack two panes into a new wrapper. A node.transitioned listener sees the wrapper become visible and sends destroy to its lifecycle machine. The wrapper passed the earlier registration check, so setup continues until moving into the destroyed wrapper throws. The failed operation leaves the destroyed wrapper registered, and may already have changed the outer order or selection.
- evidence: read
- severity: medium
- size: function
- cause: provisional wrapper is checked after registration but before show observers run
- confidence: sure

## React rehome can remove declared panes before discovering a destroyed destination
- where: src/store/lifecycle.ts:185 (unregisterNode)
- scenario: Unmount a rehoming zone with a declared child and an imperatively added pane. A node.unregistered listener for the declared child sends destroy to the rehome destination's lifecycle machine. The preflight already passed and force cannot revive a destroyed destination. moveNodes throws after the declared child has been removed, leaving the imperative pane and its owning zone registered after JSX unmount.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: rehome preflight runs before observers of the destroy-first pass can invalidate the destination
- confidence: sure

## Removing a container can silently clear accept and drag-out locks
- where: src/store/container.ts:271 (removeContainer)
- scenario: Remove the empty container capability from a node with accept and dragOut locked. A container.removed listener calls setLock to set resize on the remaining node. The nested lock event starts from the already-stripped lock set, and removeContainer then skips its own lock event because the lock reference changed. Subscribers to node.lockChanged never see accept or dragOut clear.
- evidence: read
- severity: low
- size: function
- cause: an unrelated nested lock write suppresses the pending lock-removal event
- confidence: sure

## Removing a pane can throw after deletion when auto-unsplit would promote into a destroyed parent
- where: src/store/lifecycle.ts:201 (unregisterNode)
- scenario: A root contains an autoUnsplit group with two panes. Send destroy to the root's lifecycle machine, which leaves its records registered, then unregister one pane. The pane is deleted and its removal is announced. Coalescence then tries to promote the survivor into the destroyed root, and moveNodes throws move-destroyed-parent. The pane removal should succeed with the group left intact, since promotion has no valid destination.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: automatic coalescence does not check whether the promotion destination is alive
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

<!-- done: 9 findings, files read: 8 -->
