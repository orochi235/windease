## Lifecycle throttle observers can publish a transition before its dwell is installed
- where: src/store/lifecycle.ts:85 (registerSnapshotNode)
- scenario: On a flushed store with lifecycle dwell, call flushNow from the first throttle.pending notification for a visible pane, then hide it. The first dirty mark emits pending synchronously, and the listener publishes and closes that episode. The second dirty mark opens a fresh episode for the same hide and withholds a record whose hidden state already published. A pending listener that shows the pane again instead can also make the store report hidden → visible before visible → hidden.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: separate generic and machine dirty marks around a synchronous notification
- confidence: sure

## Nested configuration writes can report changes in reverse order
- where: src/store/container.ts:57 (updateContainerConfig), src/store/container.ts:93 (setContainerState), src/store/container.ts:172 (removeContainer)
- scenario: With throttling enabled and the store flushed, use a throttle.pending listener to override a container config value when external config first changes it from A to B. The override B to C emits container.configChanged first, then the enclosing call emits A to B. A consumer applying those synchronous events ends at B while truth is C. The same sequence reverses state change events, and recreating the capability from the pending listener during removeContainer reports the new addition before the old removal.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: dirty reporting invokes observers before the mutation event
- confidence: sure

## A blur listener can refocus the subtree being hidden
- where: src/store/focus/succession.ts:50 (succeedFocus)
- scenario: Hide focused panel A while visible panel B is available. If A's blur listener calls focusNode(A), the index becomes A again and successor handling stops because focus is non-null. A ends the hide focused even though it is hidden and B could take focus.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: hide succession never marks its departing subtree against refocus
- confidence: sure

## A flush during registration can publish a blurred pane as the focused pane
- where: src/store/lifecycle.ts:106 (registerSnapshotNode)
- scenario: In a throttled store, focus and publish A, then register a fresh node B whose focus machine was set to focused before registration. If A's synchronous blur observer calls flushNow, A's blurred record publishes while B has yet to be marked for registration. The publisher leaves focusedId pointing at blurred A until another flush because it cannot yet see B's record. Subscribers to that explicit flush receive contradictory focus state.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: the focus handoff runs before the incoming record is staged for publication
- confidence: sure

## Disabling pinning can report an obsolete pin removal after a new pin is set
- where: src/store/container.ts:235 (setAllowsPinning)
- scenario: Turn off pinning in a container with pinned children A and B. From A's pin-removal listener, move B to another container and pin it there. B's new pin event fires, then the outer loop reports B's old slot changing to null. A listener maintaining a pin index from the events drops B even though it is now pinned in its new container.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: queued pin removals are emitted after callbacks can move and repin later children
- confidence: sure

## A move can activate a tab that its own move listener hid
- where: src/store/move/move-node.ts:159 (moveOne)
- scenario: Move a visible pane into a stack with show: 'dropped' and a visible selection C. A node.moved listener hides the arriving pane, for example to enforce a host visibility rule. The late arrival hook selects that hidden pane and the layout can fall back to the first visible tab, replacing C. Registration explicitly preserves the selection for a hidden arrival. A batch can also select its first crossing pane after that pane was hidden.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: move arrival bypasses the hidden-child check used for registration
- confidence: sure

## Placement listeners can invalidate the destination index reported for a move
- where: src/store/move/move-node.ts:133 (moveOne)
- scenario: Move a grid pane carrying placement.cell to the end of another container. Have its cell-removal listener reorder the destination so that pane comes first. setChildOrder is allowed during the callback and the resulting node.reordered event describes the new order. The subsequent node.moved event still reports the old last index. A batch has the same problem because it snapshots landed before emitting placement and pin notifications.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: destination indices are captured before synchronous placement observers
- confidence: sure

## Bulk child ordering emits stale index changes after a listener reorders again
- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Call setChildOrder on [A, B, C] to reverse it. On the first reorder event, a listener restores [A, B, C]. After reporting the restoration, the outer call reports A moving to index 2 even though A is at index 0. Consumers applying the events in order end with a different order from the store.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the per-child notification loop keeps emitting from a superseded order
- confidence: sure

## Focus can emit throttle.published for an episode that never emitted throttle.pending
- where: src/store/focus/focus.ts:179 (observeFocus)
- scenario: Focus a clean pane in a throttled store and call flushNow from its synchronous node.transitioned listener. The flush emits throttle.published for the staged entry. When the transition handler resumes, reportPending finds that the entry has already been drained and suppresses throttle.pending. A consumer counting or timing the documented pairs receives a completion with no start. The strategy-change and container-add paths also stage their entry before an event that can flush it.
- evidence: read
- severity: medium
- fix: src/store/container.ts, src/throttle/publisher/Publisher.ts, src/throttle/publisher/gate.ts
- size: design
- cause: staged entries are publishable before their pending notifications become observable
- confidence: sure

## A cross-parent move exposes conflicting pin indices in the destination
- where: src/store/move/move-node.ts:120 (moveOne)
- scenario: Pin A at index 0 in the destination and X at index 0 in the source, then move X to destination index 0. The insertion correctly puts X at index 1 around A, but claiming and moved listeners still read both A and X as pinned at 0. A claiming listener that reorders an unpinned sibling can displace X because the routing helper treats the two pins as contending for one slot. The batch also exposes the conflict during claiming, before it clamps the destination.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: membership carries its source pin until after the destination order is observable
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

<!-- done: 10 findings, files read: 10 -->
