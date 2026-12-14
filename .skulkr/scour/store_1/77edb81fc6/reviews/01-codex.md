## A focus listener that reparents the target leaves focus throwing after the move
- where: src/store/focus/focus.ts:32 (focusNode)
- scenario: In a desktop with raise enabled, focus a pane that has another unpinned pane above it. A synchronous focus listener moves the newly focused pane to a different container. The outer call still runs its cached raise against the old parent's order, where the pane is no longer a member, and throws after committing focus and the move. The original raise must be discarded once its parent-child relationship is gone.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: cached ancestor-child pairs survive focus callbacks
- confidence: sure

## A focus listener can make the outer raise bury the final focus target
- where: src/store/focus/focus.ts:32 (focusNode)
- scenario: In a desktop ordered [A, B], a listener redirects focus from A to B. B is already at the top when the nested focus call runs. The outer call then raises A to the top, leaving B focused underneath A. Focus forwarding should leave B raised.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: deferred raise runs after focus was redirected
- confidence: sure

## Replacement during blur can leave the focused ID pointing at a blurred node
- where: src/store/focus/focus.ts:98 (focusInner)
- scenario: While switching from A to B, a synchronous listener on A's blur unregisters B and registers a fresh pane under B's ID, as a host can do when remounting a pane. The existence check passes, but the stale B's focus machine receives the event. The currently registered B remains blurred despite focusedId naming it.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: ID existence check does not refresh the target record
- confidence: sure

## Focus succession reports a choice that a blur listener can remove before it is applied
- where: src/store/focus/succession.ts:41 (succeedFocus)
- scenario: Hide focused A while visible sibling B is the only successor. A synchronous blur listener closes B by unregistering it. Succession calls focusNode(B) after the listener returns and throws, leaving A hidden without completing hide's notification sequence. It should revalidate the choice and complete succession with no target.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: successor is resolved before a synchronous blur callback
- confidence: sure

## A cascade can leave a child registered under a deleted parent
- where: src/store/lifecycle.ts:185 (unregisterNodeInner)
- scenario: Destroy a container with a child A. In response to A's synchronous node.unregistered event, a host registers a replacement child B under the still-registered container. B was absent from the cascade's captured list. The container is then removed and B remains registered with a missing parent. A cascade must prevent registration into a subtree being removed or include the new child in teardown.
- evidence: read
- severity: medium
- fix: none
- size: design
- cause: cascade snapshots descendants without reserving the closing subtree
- confidence: sure

## Hiding the active tab can put focus on a different, unrendered tab
- where: src/store/lifecycle.ts:147 (hideNode)
- scenario: A stack contains visible tabs A, B, C in that order. B is shown and focused, and the stack sets fallback to prev. Hiding B selects A for the stack body, then the independent focus successor picks C as the next sibling. The stack withholds C, leaving keyboard focus on a tab whose pane is off screen. The default successor should follow the tab selected by fallback in that stack.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts, src/focus/successor.ts
- size: function
- cause: stack fallback and focus succession make independent sibling choices
- confidence: sure

## A policy can send focus into an unrelated hidden subtree
- where: src/store/focus/succession.ts:36 (succeedFocus)
- scenario: Hide a focused pane while a visible fallback is available. The successor policy returns a formerly used pane whose own lifecycle is still visible but whose group was hidden earlier. Validation accepts it because it checks the leaf in isolation, although the group takes that whole subtree off screen. An unusable policy answer should defer to the built-in.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: successor visibility check omits ancestors
- confidence: sure

## Unregister skips cleanup after the public lifecycle machine already reached destroyed
- where: src/store/lifecycle.ts:80 (unregisterNode)
- scenario: Send destroy to a registered container's live lifecycle machine, as src/snapshot.subtree.test.ts does, then call unregisterNode to remove the container. The early return leaves the destroyed node, descendants, and parent link or root ID in the store. Unregister should still remove the registered records and skip only the already-completed lifecycle transition.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: destroyed lifecycle state is treated as proof of removal
- confidence: sure

## Tabs registered by a stack's registration listener bypass the initial population rule
- where: src/store/lifecycle.ts:73 (registerSnapshotNode)
- scenario: A host registers a stack with show set to dropped and activeId set to A. Its synchronous node.registered listener seeds A then B before registerNode returns. The stack has not been marked as populating when those nested registrations run, so B overrides the declared initial tab. Registering the same children immediately after the parent call returns preserves A, although both sequences build the stack in one synchronous task.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: population marker is written after emitting registration
- confidence: sure

## An async callback typechecks as a transaction but commits its later changes outside it
- where: src/store/core.ts:127 (transact)
- scenario: A caller groups two pane edits in an async callback with an awaited confirmation or data load between them. The public callback type accepts it, but transaction.end fires at the first await and a history listener records the second edit separately. The synchronous API should reject async callbacks at the type boundary or support an explicit async contract.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: design
- cause: void-returning callback type admits promises that transact ignores
- confidence: sure

## A transit listener can invalidate a move's cycle check
- where: src/store/move/move-node.ts:61 (moveNode)
- scenario: Containers A and B are siblings. While A is releasing on its way into B, a synchronous transit listener moves B into A. That nested move passes validation because A still belongs to its original parent. The outer move then puts A into B using its earlier validation, creating a cycle that can hang ancestor walks. The batch path has the same unprotected interval before it assigns new parents.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: design
- cause: synchronous transit callbacks run between cycle validation and structural commit
- confidence: sure

## A move that leaves the pane in its original slot announces that it moved
- where: src/store/move/move-nodes.ts:148 (moveNodes)
- scenario: A host sends a focused pane that is already first in the dock to index zero again using the documented multi-pane command. The pane has no explicit grid cell and neither its parent nor position changes, yet node.reordered fires with equal indexes and bindAnnouncer says it moved. The single-node move and the pinned or pin-routed paths through reorderInParent can emit the same false notification.
- evidence: read
- severity: low
- fix: src/store/move/move-node.ts, src/store/move/reorder.ts
- size: function
- cause: move notifications are emitted without checking the resulting position
- confidence: sure

## Replacing the full child order skips the focused pane's reorder announcement
- where: src/store/move/reorder.ts:114 (setChildOrder)
- scenario: A host using FocusProvider sorts two visible panes by calling setChildOrder, swapping the currently focused pane with its sibling. With no pins there is no order-specific event from this call, so the announcer stays silent even though the focused pane changed position. Changing the same order with reorderInParent triggers the announcement described in the README.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: full-order replacement emits no reorder event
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
<!-- done: 13 findings, files read: 10 -->
