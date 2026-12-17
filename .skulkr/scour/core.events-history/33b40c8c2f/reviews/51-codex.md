## A machine shared by two stores can escape an outer rollback
- where: src/fsm.ts:196 (Machine ownership binding)
- scenario: Register the same createNode result in two stores, then show it inside a transaction on the second and throw from the transaction body. The last ownership binding journals the machine only in the second store, but the first store's observer also writes its node and emits a transition. The first store can announce a change the rollback undoes. Sharing a live machine should either be rejected at registration or preserve transaction boundaries in both stores.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: one transaction owner with observers from multiple stores
- confidence: sure

## Unsubscribing leaves the last transition's listeners retained
- where: src/fsm.ts:91 (Machine.latest)
- scenario: Subscribe a view to a long-lived node's lifecycle, show the node, then unmount the view and unsubscribe. If the node stays visible, the machine keeps the subscriber and its captured view data through latest.subscribers indefinitely. The current-entry check needs only transition identity after delivery.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: latest transition retains the delivery payload
- confidence: sure

## A post-commit store error puts the undo cursor back on the wrong snapshot
- where: src/history.ts:135 (HistoryController.visit)
- scenario: Undo with the documented deserialize(store, snapshot) callback while two store listeners continually respond to one another's metadata changes. The store raises event-loop after committing the restore and the listener mutations. History puts its cursor back on the pre-undo entry, although the store has already hydrated the older tree. A subsequent undo repeats the same step and redo cannot return to the pre-undo state.
- evidence: read
- severity: low
- fix: src/store/transaction.ts, src/snapshot/deserialize.ts
- size: design
- cause: restore errors carry no commit status
- confidence: sure

## A held publication lets an outer seam resize a newly locked descendant
- where: src/layout-node-adapter.ts:135 (hasLockedStripDescendant)
- scenario: On a throttled store, show a nested strip and its panes, then give one grandchild a resize lock under a nonzero notify delay. Dispatch the existing outer seam before that grandchild's new record publishes. The nested lock scan reads the old published grandchild. The dispatch checks the directly affected group in truth, finds it unlocked, and writes its new size, resizing the locked pane. Admission should use truth for the descendant lock decision.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: permission scan uses published descendants during dispatch
- confidence: sure

## A Warp-wrapped strip breaks descendant resize-lock propagation
- where: src/layout-node-adapter.ts:120 (isLayoutStrip)
- scenario: Put a group laid out by warp(stripStrategy, [bow(...)]) beside another pane in an outer strip. Lock one of the group's children against resizing and drag the outer seam. The group is treated as a non-strip because the wrapper changes the strategy name. The seam can resize the group and its locked child even though the same child is protected when the group uses the bare strip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy name check ignores transparent wrappers
- confidence: sure

## Published headless layouts lose their registered strip aliases
- where: src/layout-node-adapter.ts:120 (isLayoutStrip)
- scenario: Use runStrategyForContainer on a throttled store for nested strips registered under custom IDs, passing stripStrategy for each, and lock a leaf against resizing. Even after flushNow, the published machine is a view, while the headless strategy lookup is keyed by the live machine. The root's projection fails to propagate the leaf's lock into the group and reports a movable outer seam. With the same inputs on an unthrottled store the registered aliases resolve.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: headless strategy identity changes between truth and publication
- confidence: sure

## Async gesture commits typecheck and can write after cancellation
- where: src/gesture.ts:20 (GestureOptions.commit)
- scenario: Implement a commit as an async callback that awaits loading the destination before moving the pane. The void signature accepts it. release throws and marks the gesture canceled when it sees the promise, but the callback can resume and move the pane outside the gesture and its undo transaction. The declared callback type should reject this use at the call site, as Store.transact and HistoryController.undo do.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: TypeScript void callbacks allow promise returns
- confidence: sure

## A resize-locked pane withheld by strip zoom still blocks the outer seam
- where: src/layout-node-adapter.ts:134 (hasLockedStripDescendant)
- scenario: Put a vertical strip beside another pane in a horizontal strip. Zoom the vertical strip to its unlocked child while a sibling with lock.resize remains lifecycle-visible. The inner strip gives the locked sibling no placement, but the descendant scan treats it as rendered and freezes the group's width. The outer seam should be able to resize the only child the inner strip is drawing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifecycle visibility substituted for layout visibility
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts
src/layout-tree.ts

<!-- done: 8 findings, files read: 14 -->
