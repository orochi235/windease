## Disabling pinning emits its change before the pins are cleared
- where: src/store/container.ts:175 (setAllowsPinning)
- scenario: A host records an undo snapshot on container.allowsPinningChanged. Disabling pinning on a container with a pinned child makes that synchronous listener see allowsPinning false with the old pin still present. The event should expose the completed policy change and its resulting placement state.
- evidence: read
- severity: low
- size: function
- cause: event emitted before clearing child pins
- confidence: sure

## A blur listener can replace the focus target and strand the store's focus pointer
- where: src/store/focus/focus.ts:103 (focusInner)
- scenario: A is focused and the host calls focusNode(B). A's blur listener synchronously unregisters B and registers a new focus-capable node with the same ID, as a host rebuilding a panel can do. The ID presence check succeeds, and focusInner updates the old B's machine while focusedId points at the new, still-blurred B. The detached machine should never receive the new focus.
- evidence: read
- severity: medium
- size: function
- cause: cached target survives synchronous blur callbacks
- confidence: sure

## Focus succession throws when a blur listener closes the selected successor
- where: src/store/focus/succession.ts:42 (succeedFocus)
- scenario: Hide focused tab A with visible neighbor B. A's blur listener closes B with unregisterNode, for example to dismiss a transient panel on focus loss. Succession already chose B, so focusNode(B) throws after A was hidden and B removed. If the initiating operation was unregisterNode(A), the throw instead leaves A registered after it has lost focus. The successor should be checked again after blur.
- evidence: read
- severity: medium
- size: function
- cause: successor selected before synchronous blur callbacks
- confidence: sure

## Reusing an unregistered node leaves a permanently destroyed record in the store
- where: src/store/lifecycle.ts:36 (registerSnapshotNode)
- scenario: A host retains the Node it made with createNode, unregisters it on closing a view, then passes the same Node back to registerNode when reopening the view. Unregistration destroyed that Node's identity-stable lifecycle machine. Registration accepts it into the tree, showNode throws, and unregisterNode returns early without removing it. Registration should reject the terminal record before inserting it or deliberately rebuild its lifecycle.
- evidence: read
- severity: medium
- size: function
- cause: registration accepts a terminal lifecycle while removal assumes it means teardown is already underway
- confidence: sure

## Hiding a panel after a synchronous reopen still moves focus away
- where: src/store/lifecycle.ts:144 (hideNode)
- scenario: A host handles the hidden lifecycle notification for active, focused tab A by calling showNode(A), for example after a synchronous dismissal veto. The outer hideNode resumes and runs tab fallback and focus succession even though A is visible again, selecting a different active tab and moving focus away. Those departures should depend on A still being hidden.
- evidence: read
- severity: low
- size: function
- cause: hide side effects use pre-notification state
- confidence: sure

## A move listener can reparent a node twice and leave it listed in two containers
- where: src/store/move/move-node.ts:61 (moveNode)
- scenario: During A → B for panel P, a one-shot releasing listener redirects P to C by calling moveNode. The inner move accepts a transit already in releasing and places P under C. The outer move resumes using A as its saved source and adds P to B, leaving C's childOrder still listing P even though P points to B. A second move must not be allowed to interleave its structural writes with an in-flight move of the same node.
- evidence: read
- severity: high
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: design
- cause: synchronous transit events allow reparenting during a partially applied move
- confidence: sure

## A transaction-begin listener can invalidate a batch's source and leave a duplicate child
- where: src/store/move/move-nodes.ts:93 (moveNodes)
- scenario: A host's transaction.begin listener flushes a pending store update that moves P from A to C. The pending moveNodes([P], B) already captured A as P's source, so after the listener returns it removes P from A and B, changes P's parent to B and inserts it there, leaving C still listing P. The batch should validate its sources after begin callbacks or prevent conflicting writes while its plan is outstanding.
- evidence: read
- severity: medium
- size: design
- cause: batch topology captured before synchronous transaction.begin
- confidence: sure

## A stack populated from its registration callback loses its declared active tab
- where: src/store/lifecycle.ts:71 (registerSnapshotNode)
- scenario: Register a stack configured with show: 'dropped' and activeId A. A synchronous node.registered listener constructs its initial tabs A and B. The parent is marked as populating only after the listener returns, so both tabs are treated as drop arrivals and B replaces A. Initial tabs registered in the stack's synchronous construction task should preserve the declared active tab.
- evidence: read
- severity: medium
- size: line
- cause: population tracking starts after publishing registration
- confidence: sure

## Focus succession accepts a visible leaf inside a hidden subtree
- where: src/store/focus/succession.ts:36 (succeedFocus)
- scenario: A host's successorPolicy returns the remembered editor in another group. The group has been hidden with hideNode, while the editor's own lifecycle is still visible. Closing the current editor accepts the hidden group's editor as successor and reports it as focused, although navigation excludes it and the user cannot reach it on screen. The unusable policy answer should fall back to the built-in selection.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts, src/focus/successor.ts
- size: function
- cause: policy validation checks the leaf lifecycle without checking its ancestors
- confidence: sure

## Reading a cached ContainerHost layout immediately after setChildOrder returns the old order
- where: src/store/move/reorder.ts:114 (setChildOrder)
- scenario: A headless host reads the layout of an unpinned strip [A, B], calls setChildOrder with [B, A], then reads layout again to draw the new arrangement. With no pins changed and no reorder event, the host returns its cached [A, B] placement until the store's subscriber microtask. The synchronous read should reflect the new order, as it does after reorderInParent.
- evidence: read
- severity: low
- size: function
- cause: bulk order replacement has no synchronous order-change event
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
