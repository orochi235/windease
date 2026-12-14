## A focus listener can leave a later store event reporting an already reversed transition
- where: src/store/focus/focus.ts:113 (focusInner)
- scenario: Subscribe to A's focus machine to focus visible B when A receives focus. Call focusNode(A). The nested call blurs A and focuses B, then the outer call emits node.transitioned claiming A just became focused. A listener maintaining the focused ID from these events ends on A while focusedIdTruth is B.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: focus event emitted after reentrant machine observers
- confidence: sure

## A reentrant show or hide can emit a transition whose states are identical
- where: src/store/lifecycle.ts:119 (showNode)
- scenario: Hide a node and subscribe to its lifecycle machine to call hideNode when the next state is visible. Call showNode. The nested hide emits visible → hidden, then the outer show reads the live hidden state and emits hidden → hidden. Likewise, a hide reversed by a machine listener calling showNode emits visible → visible.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: lifecycle event computed after reentrant machine observers
- confidence: sure

## A successor policy can have its own focus change immediately undone
- where: src/store/focus/succession.ts:41 (succeedFocus)
- scenario: Hide focused A. A successor policy synchronously focuses an independent visible B through the supplied store and returns undefined to defer. If A's next visible sibling is C, the outer succession still calls blurAll and focuses C even though focus already left A in the policy callback.
- evidence: read
- severity: low
- fix: src/store/focus/succession.ts
- size: line
- cause: departing focus checked only before the policy callback
- confidence: sure

## A throttled registration can leave a deleted ID in childOrder
- where: src/store/lifecycle.ts:70 (registerSnapshotNode)
- scenario: On a throttled store, a throttle.pending listener unregisters a newly inserted panel when it first sees the panel's ID. Registration has already put the panel in the map, but has yet to append it to its parent's childOrder. Unregister removes the record and returns, then registration appends the now-deleted ID and emits node.registered. For a root the same sequence leaves its deleted ID in rootIds.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts
- size: function
- cause: registration exposes partially committed topology to synchronous pending observers
- confidence: sure

## Redirecting focus during a pending notification can leave two machines focused
- where: src/store/focus/focus.ts:110 (focusInner)
- scenario: In a throttled store with clean pending state and no focus, focus child A. Updating its parent's focus memory emits throttle.pending for that parent before A's machine gets the focus event. A pending listener focuses B in a different parent. The nested blur of A is refused because A's machine is still blurred, B becomes focused, and the outer call resumes and focuses A too. The global ID points only to B, and focusNode(A) subsequently short-circuits on A's machine state.
- evidence: read
- severity: high
- fix: src/throttle/publisher/mark.ts
- size: function
- cause: synchronous publication observer between assigning the global ID and transitioning the machine
- confidence: sure

## A strategy change can report a state clear after a listener has initialized the new state
- where: src/store/container.ts:101 (setStrategy)
- scenario: Switch a container with saved state from strip to grid. A container.strategyChanged listener initializes grid's state with setContainerState. Its stateChanged event reports the new value, then the outer strategy change emits an old-state-to-undefined event even though the new state is already present. An event-based state mirror ends up empty.
- evidence: read
- severity: low
- fix: src/store/container.ts
- size: function
- cause: state-clear event emitted after invoking strategy-change listeners
- confidence: sure

## A batch move reports stale source indexes after a transaction-begin reorder
- where: src/store/move/move-nodes.ts:82 (moveNodes)
- scenario: Move A and B from a source ordered [A, B, C]. A transaction.begin listener reconciles that parent's order to [C, B, A] with setChildOrder, which the structural guard permits. The batch still lands [A, B] and reports A's origin as index 0, even though the last applied source order put A at index 2 and B before A.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: order snapshots captured before synchronous transaction observers run
- confidence: sure

## The imperative README example registers its child before its parent exists
- where: src/store/lifecycle.ts:53 (registerSnapshotNode)
- scenario: Run the README's Imperative API snippet with its fresh Store. Its first registration references root, which the snippet never registers, so it throws NodeNotFoundError before rendering the Provider. The example needs a registered root container and showNode calls for the nodes it expects to render.
- evidence: read
- severity: medium
- fix: README.md
- size: line
- cause: example omits parent setup and lifecycle activation
- confidence: sure

## Staggered publication can expose a child order containing an unpublished registration
- where: src/store/lifecycle.ts:71 (registerSnapshotNode)
- scenario: With stagger.batch set to 1, update the config of an already published parent and then register a panel under it before the next publication wave. The parent is eligible and sorts ahead of the new child. The first wave publishes the parent's updated childOrder, which already names the panel, while getNode(panel) still returns undefined. Registration should link the two records into one publication group as moves and removals do.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: line
- cause: parent and child registration updates marked independently
- confidence: sure

## Hiding a tab can hand away focus after a fallback listener has reopened it
- where: src/store/lifecycle.ts:160 (hideNode)
- scenario: Focus active tab A in a stack configured with fallback next. Subscribe to container.configChanged to reopen A and restore its selection if the automatic fallback selects B, then call hideNode(A). The listener leaves A visible and selected, but hideNode continues into succession and blurs A. The existing reopened-tab check only runs before fallback notifies listeners.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: line
- cause: lifecycle revalidated before a second synchronous callback boundary
- confidence: sure

## Reordering one parent can leave a moved child's pin outside its new parent
- where: src/store/move/reorder.ts:125 (setChildOrder)
- scenario: Reverse [A, B, C] to [C, B, A] with A and C pinned. In C's node.pinnedChanged listener move A to an empty destination that allows pinning. The nested move settles A's pin at 0, but the outer pin-clamp loop resumes over its original order and rewrites A's pin to 2. A is the destination's only child and a subsequent insertion can route around the wrong held slot.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: pin clamp applies pre-callback child order without rechecking membership
- confidence: sure

## Flushing during a transit callback publishes a pane in neither parent's order
- where: src/store/move/move-node.ts:73 (moveNode)
- scenario: A throttled host calls flushNow in a node.transitioned listener for claiming to synchronize the view for its animation. The move has already removed the pane from the source order, but has not changed its parentId or inserted it at the destination. flushNow publishes the pane and source at that intermediate point and calls subscribers. A subscriber sees a pane still reporting its old parent but absent from both parents' orders, despite the atomic reparenting contract. moveNodes exposes the same window for its crossing panes.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/store.ts
- size: design
- cause: publication can flush before structural updates are joined and committed
- confidence: sure

## A deferred raise ignores a container policy changed by a focus listener
- where: src/store/focus/focus.ts:32 (focusNode)
- scenario: Focus A beneath B in a desktop container with raise set to focus. A synchronous focus listener disables that policy through updateContainerConfig, for example when entering a mode that holds the stacking order. The deferred raise confirms A's ancestry and the arrange lock but still puts A above B using the policy captured before the callback.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: line
- cause: deferred raise rechecks ancestry and lock only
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
