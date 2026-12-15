## A state write can cross an intervening round trip through another strategy
- where: src/store/container.ts:167 (setContainerState)
- scenario: A container with strategy A and nonempty state changes to B. A strategyChanged listener calls setContainerState with B's state, which first delivers the pending state reset. During that reset, a stateChanged listener changes B to C and back to B. The suspended write now sees the same strategy ID and container installation and applies state from the first B installation to the new one. Each strategy change is supposed to discard the outgoing installation's state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy ID comparison cannot detect a round trip
- confidence: sure

## Adding a container bypasses the structural listener guard
- where: src/store/container.ts:221 (ensureContainer)
- scenario: During unregisterNode's transaction.begin, a listener promotes the departing leaf with ensureContainer. The promotion succeeds and reports container.added even though the same listener would be refused by removeContainer or registerNode. The new container is then destroyed by the in-progress removal. The topology guard should reject capability addition as it rejects removal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing structural reentrancy check
- confidence: sure

## A later transaction can reach a history listener before the previous transaction ends
- where: src/store/core.ts:237 (transact)
- scenario: Register a transaction.end listener that starts a second transaction when the first label ends, then attach the history begin/end listeners documented for Store. By the time the first end listener runs, txnDepth is zero, so history sees begin(first), begin(second), end(second), end(first). The second transaction mutates inside history's still-open first step and the two changes can be grouped into one undo step. The pair for the first transaction should finish delivery before a new pair reaches those observers.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: transaction depth resets before end event delivery
- confidence: sure

## Ordinary focus changes emit a raise transaction even when the order stays the same
- where: src/store/focus/focus.ts:36 (focusNode)
- scenario: In a desktop with raise: 'focus', A has focus and B is already last in childOrder, with no listeners changing either pane. Focus B. pendingRaises includes all eligible ancestors merely because A currently has focus, so transaction.begin/end with label raise fire even though raisedOrder won't move B. The same call with no prior focus emits no transaction, and the no-op raise test in src/store.policies.test.ts establishes that nothing moving should open no transaction.
- evidence: read
- severity: low
- fix:
- size: design
- cause: prospective ancestor list treated as proof of a reorder
- confidence: sure

## Focus succession gives up when the first candidate disappears at the start of a raise
- where: src/store/focus/succession.ts:101 (succeedFocus)
- scenario: A is focused in a raise-on-focus desktop ordered A, B, C. Hide A. B is the next shown pane, but a transaction.begin listener hides B when the successor raise starts. focusInner correctly rejects the revalidated B, then succeedFocus emits to: null without trying C, which is still shown and focusable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: candidate validation and retry stop before the focus transaction
- confidence: sure

## A pane rescued by its blur listener still loses focus when its old group hides
- where: src/store/focus/succession.ts:92 (succeedFocus)
- scenario: A visible group contains focused pane A. On A's blurred event, move A to another visible container that also contains a focusable pane. Hide the group. The pre-blur successor policy path already preserves focus when A is moved out, but the post-blur path only checks whether the old group reopened, so it proceeds with succession and can focus the other pane despite A having escaped the same departure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: post-blur guard omits subtree membership revalidation
- confidence: sure

## Stack fallback ignores the active tab once the configured ID is stale
- where: src/store/fallback.ts:12 (stackFallback)
- scenario: A stack has visible A, B, C and activeId A. Remove A with no fallback configured, leaving the stale ID as documented while the layout displays B. Enable fallback: 'next' and hide B. Layout displays C as an implicit default, but no selection is written even though the active tab departed. Showing B again takes selection back from C. Fallback should commit C on the hide.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: departure selection uses configured ID without resolving the effective active child
- confidence: sure

## Reopening a tab from its blur listener restores focus behind the selected tab
- where: src/store/lifecycle.ts:113 (registerSnapshotNode lifecycle observer)
- scenario: In a stack with active A, visible B and fallback: 'next', focus A and register a focus blur listener that reopens A. Hide A. The lifecycle observer sets activeId to B before blurring A, the blur listener shows A, and succession restores focus to A as intended for a reopened pane. The stack still shows B, leaving keyboard focus on a pane it withholds. Reopening should keep selection and restored focus consistent.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: design
- cause: tab fallback commits before the departure is settled
- confidence: sure

## Rehome can destroy mounted bindings before finding out that the destination is gone
- where: src/store/lifecycle.ts:186 (unregisterNode)
- scenario: Unmount a JSX parent with rehome set, one JSX-owned child, and one store-created child. The binding supplies DESTROY_BEFORE_REHOME for the owned child. A node.unregistered listener for that child sends destroy to the rehome destination's lifecycle machine, which the structural method guard does not intercept. moveNodes then throws on the destroyed destination. The owned child is already gone, the survivor is not rehomed, and the unmounted parent's store record survives.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: destination remains mutable across observable partial teardown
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
