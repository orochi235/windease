## A blur listener can leave focus inside a subtree being hidden
- where: src/store/lifecycle.ts:95 (registerSnapshotNode lifecycle observer)
- scenario: Focus a panel in a visible group. A focus-transition listener restores focus to another panel in that group when the first blurs. Hide the group. Succession treats the listener's new focus as authoritative and skips the outside candidate, leaving focusedId and the successor event pointing to a panel the user can no longer see.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: hide succession does not mark the hidden subtree as departing
- confidence: sure

## A pending observer can reverse the order of lifecycle transition events
- where: src/store/lifecycle.ts:85 (registerSnapshotNode lifecycle observer)
- scenario: In a throttled store, flush a visible panel, then hide it. A throttle.pending listener immediately calls showNode for that panel. The store emits hidden → visible first and visible → hidden second, so a listener projecting lifecycle from node.transitioned ends up marking a visible panel hidden.
- evidence: read
- severity: medium
- size: function
- cause: dirty marking calls observers before announcing the transition
- confidence: sure

## Container config observers can receive an older write after its replacement
- where: src/store/container.ts:57 (updateContainerConfig)
- scenario: In a throttled store with a flushed stack, call setActiveChild for tab B. A throttle.pending listener selects tab C for the same stack. A listener mirroring container.configChanged receives B → C and then A → B, leaving its mirror on B while truth is on C.
- evidence: read
- severity: medium
- size: function
- cause: immediate pending callback precedes the config mutation event
- confidence: sure

## Container state events can report a stale value after its replacement
- where: src/store/container.ts:93 (setContainerState)
- scenario: After flushing a throttled store, set container state to B. A throttle.pending observer immediately replaces it with C. A container.stateChanged listener sees B → C followed by A → B, although C is the final state.
- evidence: read
- severity: medium
- size: function
- cause: dirty marking invokes subscribers before the state event
- confidence: sure

## Removing a container can announce removal after it has already been recreated
- where: src/store/container.ts:172 (removeContainer)
- scenario: Remove an empty container after flushing a throttled store. A throttle.pending handler calls ensureContainer on the same node with a new strategy. A listener tracking container.added and container.removed sees the new capability added and then the old removal, so a registry keyed by node ID drops the live container.
- evidence: read
- severity: medium
- size: function
- cause: immediate pending callback precedes the removal event
- confidence: sure

## Disabling pinning can announce a pin removal after the child has been repinned
- where: src/store/container.ts:235 (setAllowsPinning)
- scenario: Turn pinning off in a container with two pins. In the first child's node.pinnedChanged handler, enable pinning and pin the second child again. The second child's pin event reports the new pin, then the outer loop reports its earlier removal. The last event for that child disagrees with getPinnedIndex.
- evidence: read
- severity: medium
- size: function
- cause: later entries in the pin-event batch are emitted after reentrant edits
- confidence: sure

## A pending listener can save a snapshot with mismatched parent links during a move
- where: src/store/move/move-node.ts:103 (moveOne)
- scenario: In a flushed throttled store, move a panel between containers. A throttle.pending handler calling serialize when the source or destination becomes pending sees a live node missing from its recorded parent's childOrder. A subsequent deserialize rejects that snapshot. moveNodes exposes the same mismatch while it removes the moving IDs from parent orders.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: dirty marking invokes observers between the two sides of a tree update
- confidence: sure

## A pending listener can save an invalid snapshot while unregistering a panel
- where: src/store/lifecycle.ts:264 (detachAndRemove)
- scenario: Unregister a visible nonfocused panel from a flushed throttled store. Saving from the parent's throttle.pending callback captures the panel, still visible and pointing to the parent, after the parent has dropped it from childOrder. Deserializing the saved snapshot fails validation.
- evidence: read
- severity: medium
- size: function
- cause: parent dirty notification precedes lifecycle destruction and removal
- confidence: sure

## A move can announce an arrival index superseded by a placement observer
- where: src/store/move/move-node.ts:133 (moveOne)
- scenario: Move a cell-assigned grid panel to a target at index 0. In node.placementChanged for the cleared cell, place it at index 1 using setChildOrder, as a host restoring controlled order can do. The move reports toIndex 0 despite the panel already sitting at 1. moveNodes also snapshots the landing order before firing placement and pin observers, then uses it for its move and reorder events.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: event indexes are captured before callbacks that can reorder
- confidence: sure

## Setting child order can report a reorder that a pin listener already superseded
- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Set the order to [B, A] for siblings initially [A, B] with A pinned. A pin listener restores [A, B] when A's pin moves to 1. The inner call emits the restoration, then the outer call still announces the [B, A] permutation, although the store has settled on [A, B].
- evidence: read
- severity: medium
- size: function
- cause: reorder events use the requested permutation after reentrant pin notifications
- confidence: sure

## A focus handoff can publish a blurred pane as the focused pane during registration
- where: src/store/lifecycle.ts:106 (registerSnapshotNode)
- scenario: In a throttled store with a published focused pane A, register a new node B whose focus machine is already focused. Call flushNow from A's blur event. A's new blurred record is dirty, but B's registration has yet to be staged. The flush leaves published focusedId at A while its published focus machine is blurred, and B is absent. A subscriber rendering that publication sees a contradictory focus state.
- evidence: read
- severity: medium
- size: function
- cause: registration adopts focus before staging the incoming record for publication
- confidence: sure

## Direct lifecycle destruction leaves focus on a destroyed pane
- where: src/store/lifecycle.ts:89 (registerSnapshotNode lifecycle observer)
- scenario: Use the supported direct lifecycle send path to destroy a focused pane in a two-pane container. The pane stays registered as intended, but focusedId and the focus machine still point to the destroyed pane even though it can no longer render. The visible neighbor never receives succession.
- evidence: read
- severity: medium
- size: function
- cause: lifecycle observation only handles focus succession for hidden transitions
- confidence: sure

## Focus memory can be written into an ancestor the focused pane has left
- where: src/store/focus/succession.ts:76 (rememberFocus)
- scenario: In a flushed throttled store, focus a panel in a group under root R. A throttle.pending observer for the group moves the group to root S. Move settlement correctly remembers the pane under S, then the original focus walk resumes through its captured group record and writes the pane into R's lastFocusedId as well.
- evidence: read
- severity: medium
- size: function
- cause: ancestor traversal resumes from a pre-callback membership record
- confidence: sure

## Raising a pane can announce an order that a pending observer already restored
- where: src/store/focus/focus.ts:107 (raiseIn)
- scenario: Raise A above B in a flushed throttled store. A throttle.pending listener on their parent restores [A, B] with setChildOrder. The restoration reports its reorders, then raiseIn reports A moving to the last slot even though A remains first.
- evidence: read
- severity: medium
- size: function
- cause: order notification follows a callback that can supersede the raise
- confidence: sure

## A hidden arrival can displace the selected tab in a stack
- where: src/store/move/move-node.ts:159 (moveOne)
- scenario: Move a pane into a show: 'dropped' stack whose active tab is B and whose first tab is A. A node.moved listener hides the arriving pane. The arrival logic still sets activeId to the hidden pane. Since hidden panes are excluded from layout, the stack falls back to A, switching off B even though the arrival cannot be shown. A batch move has the same issue when its first crossing pane is hidden.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts, src/store/move/move-nodes.ts
- size: function
- cause: move activation ignores visibility and batch selection uses the first crossing pane unconditionally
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

<!-- done: 15 findings, files read: 10 -->
