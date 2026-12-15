## A pending observer can make config and state change events arrive in reverse order
- where: src/store/container.ts:57 (updateContainerConfig), src/store/container.ts:93 (setContainerState)
- scenario: With throttling on and a clean container, a host listens for its first throttle.pending event and synchronously updates that same config or state from B to C. An outer A-to-B write has already replaced the record but has yet to emit its change event. The listener emits B-to-C first, then the outer call emits A-to-B while truth is C. A consumer applying event payloads ends at B.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: pending callback precedes the mutation event
- confidence: sure

## Removing a container can emit its removal after a pending observer has added it back
- where: src/store/container.ts:172 (removeContainer)
- scenario: With throttling on and a clean empty container, a throttle.pending listener restores its container with ensureContainer as soon as truth shows it gone. A container.added event arrives before the old container.removed event, and the removed event runs while the node has the new capability. A listener tearing down its container binding on removal tears down the replacement.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: function
- cause: pending callback precedes removal notification
- confidence: sure

## A pending observer can reverse lifecycle events and attach dwell to a duplicate publication
- where: src/store/lifecycle.ts:85 (registerSnapshotNode lifecycle observer)
- scenario: With a clean visible pane and lifecycle dwell enabled, a throttle.pending listener calls showNode when hideNode first makes truth hidden. The nested hidden-to-visible event arrives before the outer visible-to-hidden event. If the listener instead calls flushNow during a standalone hide, the hidden record publishes before the lifecycle tag is staged, then the same hide creates a second dirty episode.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: untagged dirty notification interrupts lifecycle bookkeeping
- confidence: sure

## A blur listener can keep focus inside a subtree that just hid
- where: src/store/focus/succession.ts:50 (succeedFocus)
- scenario: A focused pane is inside a group being hidden, with a visible focusable peer outside it. A synchronous focus-blur listener restores focus to the pane or another pane in that group. The hidden path never marks the group as departing, so focusNode accepts the redirect and succession reports focus inside the hidden group. The visible peer should get focus.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: departure guard covers teardown but skips hiding
- confidence: sure

## Focus memory can be written back into an ancestor the focused subtree has left
- where: src/store/focus/succession.ts:70 (rememberFocus)
- scenario: Focus a pane inside a group under root A with throttling enabled. On the group's first throttle.pending event, move the group into root B. The move repairs focus memory and keeps the same focused pane. The suspended rememberFocus then follows its cached membership to root A and records a pane that is now under root B.
- evidence: read
- severity: low
- fix: src/store/focus/succession.ts
- size: function
- cause: ancestor cursor uses a record captured before a synchronous callback
- confidence: sure

## Destroying a focused pane through its lifecycle machine leaves focus on the destroyed pane
- where: src/store/lifecycle.ts:89 (registerSnapshotNode lifecycle observer)
- scenario: Focus a visible pane with a visible sibling, then call its public lifecycle.send('destroy'), the same direct transition exercised in store.structural-observers.test.ts. The pane correctly stays registered, but its lifecycle is terminal while its focus machine and focusedId still say focused. Explicit unregister or hide runs succession; direct destruction never releases focus or picks the visible sibling.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: lifecycle observer reconciles focus only on hide
- confidence: sure

## A single move announces arrival before repairing the moved pane's pin
- where: src/store/move/move-node.ts:138 (moveOne)
- scenario: Move a pane pinned at index 0 into another container at index 1. A node.moved listener reads the pane at target index 1 with pin 0. In a destination that opts out of pinning, it likewise still reads a pin. moveNodes clamps the destination before announcing the same arrival, whereas moveNode leaves the foreign pin in place through its idle transition and fixes it during settle.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: destination pin normalization follows arrival events
- confidence: sure

## Move notifications can report a destination slot superseded by a placement observer
- where: src/store/move/move-node.ts:133 (moveOne), src/store/move/move-nodes.ts:148 (moveNodes)
- scenario: Move a pane into a container that already has a child, passing an arrivalPlacement patch. A node.placementChanged listener calls setChildOrder to put the pane in the other slot, as a host synchronizing controlled order can do. node.moved then reports the slot captured before that callback, while truth and the intervening reorder event give the other slot. A mixed batch can also report superseded same-parent reorders from that stale order.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: destination indices captured before synchronous placement notifications
- confidence: sure

## setChildOrder keeps emitting obsolete sibling positions after a nested reorder
- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Set [A, B, C] to [C, B, A]. When the first node.reordered event for C fires, a listener restores [A, B, C]. After the nested reorder finishes, the original call emits A as moving to index 2 even though A is back at index 0. The per-pane reorder path checks whether its order survived synchronous observers before emitting.
- evidence: read
- severity: medium
- fix: src/store/move/reorder.ts
- size: function
- cause: bulk event loop never rechecks the committed order
- confidence: sure

## A strategy swap can report old state clearing on a replacement node
- where: src/store/container.ts:116 (setStrategy)
- scenario: Change a container with strategy state to a different strategy. A synchronous container.strategyChanged listener unregisters it and registers a fresh container under the same ID with the requested strategy and no state. The outer swap then emits container.stateChanged carrying the removed node's prior state, even though the new record has never had that state.
- evidence: read
- severity: low
- fix: src/store/container.ts
- size: line
- cause: deferred state event checks strategy and state without checking node identity
- confidence: sure

## A throttled raise can announce a reorder after a pending observer reverses it
- where: src/store/focus/focus.ts:107 (raiseIn)
- scenario: Raise A in a clean throttled parent ordered [A, B]. The parent's throttle.pending listener restores [A, B] with setChildOrder. The nested reorder is reported first, and raiseIn then announces that A moved from 0 to 1 even though truth still has A at 0.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: function
- cause: order replacement calls pending observers before the raise event
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/reorder.ts

<!-- done: 11 findings, files read: 10 -->
