## A chained strategy change drops the outgoing state's reset event
- where: src/store/container.ts:148 (setStrategy)
- scenario: Set state on strategy A, then switch to B with a strategyChanged listener immediately switching to C. The B switch clears A's state and defers its stateChanged event. The C switch sees undefined and schedules no reset, and B's reporter now skips because C is current. Observers receive no stateChanged event for the actual removal of A's state.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: deferred reset tied to the intermediate strategy
- confidence: sure

## Hiding a group blurs a pane that the successor policy has already moved to safety
- where: src/store/focus/succession.ts:56 (succeedFocus)
- scenario: Focus a pane inside a visible group. When the group is hidden, have the successor policy move the pane into a visible root and defer to the built-in policy. The move preserves focus and the pane is now outside the hidden group. The old handoff still calls blurAll and can redirect or clear focus because it only rechecks the focused ID and the group's lifecycle.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: subtree membership is not revalidated after the policy callback
- confidence: sure

## Moves and rehome can put live panes under a terminally destroyed container
- where: src/store/move/move-node.ts:55 (moveOne), src/store/move/move-nodes.ts:29 (moveNodes), src/store/lifecycle.ts:223 (assertRehome)
- scenario: Destroy an empty target with its public lifecycle machine, which intentionally leaves the record registered. Move a visible pane into it, or unregister another container with rehome pointing to it. The moves accept the terminal container, showNode cannot revive it, and the next full snapshot drops the pane along with its new parent. Registering a new child directly under the same target is already refused.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: destination validation ignores lifecycle state
- confidence: sure

## A batch reorder reports a second move for a pane whose slot the listener already changed
- where: src/store/move/move-nodes.ts:154 (moveNodes)
- scenario: Start with [a,b,c,d] and moveNodes([a,b], parent, 2), producing [c,d,a,b]. In the reorder listener for a, setChildOrder to [d,c,b,a]. The nested order operation reports b from 3 to 2. The outer batch then reports b from 1 to 2, pairing the original order with the newer operation's slot. The one-pane reorder path suppresses this superseded notification.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: reorder events combine original offsets with a superseding order
- confidence: sure

## A hidden first arrival prevents the visible remainder of a batch from activating
- where: src/store/move/move-nodes.ts:196 (moveNodes)
- scenario: Move a hidden tab followed by a visible tab from one container into a stack with show: 'dropped'. showArrival skips the hidden first tab and the visible arrival is never considered. The existing tab stays active even though the batch brought in an eligible tab.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: arrival selection occurs before filtering hidden panes
- confidence: likely

## Claiming and moved observers see broken source pin slots
- where: src/store/move/move-node.ts:94 (moveOne), src/store/move/move-nodes.ts:113 (moveNodes)
- scenario: In a source ordered [moving,pinned,other], pin the middle pane to slot 1 and move the first pane out. A claiming or moved listener reads source order [pinned,other] and a pin index of 1 for pinned. Source slot repair later restores [other,pinned], so an observer laying out or persisting the announced move reads a different source arrangement from the settled move.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: destination pins settle before notification while source pins settle after it
- confidence: sure

## A deferred focus raise can clear existing focus after the target is removed
- where: src/store/focus/focus.ts:135 (focusInner)
- scenario: Focus pane a, then call focusNode(b) where b has a pending raise. A transaction.begin listener unregisters b before the raise callback starts. focusInner blurs a before checking that b still has a focus machine, leaving no focused pane even though the currently focused pane survived and the requested target had already vanished.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: live target is looked up after blurring the previous focus
- confidence: sure

## A superseded pinned reorder clears the pane's grid cell
- where: src/store/move/reorder.ts:84 (applyReorder)
- scenario: Pin a pane with an explicit grid cell and reorder it. A node.pinnedChanged listener rejects the new order by restoring the original childOrder with setChildOrder. The pane remains in its original slot and the superseded reorder notification is skipped, but applyReorder still deletes the cell using the abandoned order's index, changing the layout.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: cell release checks the stale result before verifying the order is current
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

<!-- done: 8 findings, files read: 10 -->
