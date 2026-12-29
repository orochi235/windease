## A frozen published machine can become a live store machine without ever updating its state
- where: src/fsm.ts:315 (MachineView ownership)
- scenario: Read a visible node from a throttled store, unregister it, and pass that retained published record to registerNode. The view still says visible, so registration passes the destroyed-state check. Ownership attaches to the destroyed underlying machine, which refuses show and hide, while the newly registered record permanently reads visible. Registration should reject the destroyed machine or install a valid live machine.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: ownership delegates to the live machine without validating the view's frozen state
- confidence: sure

## An unowned machine can hang while draining reentrant subscriber transitions
- where: src/fsm.ts:260 (Machine.deliver)
- scenario: A standalone visibility machine has a subscriber that sends hide on visible and show on hidden, for example when two bindings continually reassert opposite visibility. One show advances the machine, then every delivered transition appends the next one to the array being iterated. The initiating call never returns and the array keeps growing. Delivery should stop a feedback loop as store-owned delivery does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded drain of a queue that subscribers can extend
- confidence: sure

## A transition can overtake an earlier notification when an entry hook registers the machine
- where: src/fsm.ts:126 (Machine.send)
- scenario: Start with an unregistered node whose custom lifecycle entry callback registers it on becoming visible, then calls store.hideNode. A subscriber already attached to the machine hears hidden while the entry callback is still on the stack, then hears the original visible transition after the callback exits. It should hear visible followed by hidden, in acceptance order.
- evidence: read
- severity: low
- fix:
- size: design
- cause: acquiring a store owner switches delivery queues during an in-flight transition
- confidence: sure

## An event loop in a second store makes a rolled-back action look committed
- where: src/errors.ts:78 (changeStands)
- scenario: A gesture uses store A for its undo transaction. Its commit edits a pane in A and updates a linked pane in store B. B's committed update triggers an event loop and throws through the callback. A rolls back its edit, but changeStands treats B's error as proof that A's edit survived, so the gesture reports commit. A history restore wrapped in A's transaction can similarly leave its cursor advanced past an edit A rolled back.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts, src/gesture.ts, src/history.ts
- size: design
- cause: a delivery error's code carries no transaction provenance
- confidence: sure

## A gesture can announce a commit before the enclosing store transaction rolls back
- where: src/gesture.ts:246 (Gesture.release)
- scenario: A host batches releasing an armed gesture and a second edit in store.transact. The gesture uses that store for its labeled undo wrapper. The release's inner transaction returns after its savepoint succeeds, so release returns true and onEnd receives commit. The second edit then fails a lock check and the outer transaction undoes the gesture's mutation. The commit notification should wait for the containing operation to commit.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: design
- cause: a nested transaction's successful return is treated as final commit
- confidence: sure

## A late-release callback can consume the release belonging to a new press
- where: src/gesture-dom.ts:296 (startPointerSession.onPress)
- scenario: A mouse release is missed outside the document. The user presses again and the browser reuses the mouse's pointer ID. The new pointerdown cancels the old session. If its cancel callback uses the documented end(afterRelease) cleanup pattern, the old session waits and calls afterRelease on the new press's pointerup. A host using the callback to suppress the abandoned gesture's click can suppress the new click instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a cancel callback can rearm the release wait after the replacement press arrives
- confidence: sure

## A pointer session cannot follow a secondary-button press
- where: src/gesture-dom.ts:265 (startPointerSession.onMove)
- scenario: A host calls startPointerSession with a right-button PointerEvent to implement a context drag. The first movement has buttons equal to 2, and the session cancels for primary button lost. Even without movement, the right-button pointerup cancels instead of releasing. The public press contract accepts and describes following this press, but the session always tests the primary button.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the initiating button is discarded
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 7 findings, files read: 5 -->
