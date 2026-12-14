## The advertised error catch misses a grid configuration error
- where: src/errors.ts:43 (WindeaseError)
- scenario: A host catches WindeaseError around grid layout and supplies maxItems together with maxCols. The grid throws a plain Error, so the advertised base-class catch misses an ordinary library configuration error.
- evidence: read
- severity: low
- fix: src/layout/grid/dims.ts
- size: line
- cause: grid config validation constructs Error directly
- confidence: sure

## An old machine unsubscribe removes a later registration of the same callback
- where: src/fsm.ts:64 (Machine.subscribe)
- scenario: Subscribe a stable callback, tear it down, subscribe it again, then run the old teardown a second time from the original owner. The next transition silently misses the new subscription because both teardown closures delete the same function key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registrations share callback identity
- confidence: sure

## Window release watchers miss releases stopped by descendant handlers
- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: A host follows the Custom Seam story and uses the default watcher. After capture is lost, the pointer is released over a child widget whose pointerup handler stops propagation. The release never reaches the bubbling window listener, leaving the gesture and its window listeners active until a later cancellation. The fallback should observe that release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release fallback defaults to the bubble phase
- confidence: sure

## An arm subscriber can cancel a gesture and still leave its target marked
- where: src/gesture.ts:111 (Gesture.offer)
- scenario: A host subscribes to the gesture and cancels when the offered pane is removed, then uses onArm to mark the target. During offer, the subscriber cancels, which clears the marker through onArm(null). The outer offer then calls onArm with the removed target and returns true while the gesture is idle. A canceled offer should leave the target unmarked and report false.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offer publishes arm effects after a reentrant state change
- confidence: sure

## A transaction-begin listener can cancel a release that still commits
- where: src/gesture.ts:133 (Gesture.release)
- scenario: A custom seam uses store.transact as its undo wrapper and a transaction.begin listener cancels the active gesture when the host switches interaction mode. The cancellation runs onEnd, then the transaction body still commits the armed operation and release reports success. Canceling before commit should prevent that commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release checks its generation before opening the transaction only
- confidence: sure

## A failed restore can leave an empty history reporting undo available
- where: src/history.ts:83 (HistoryController.visit)
- scenario: With three entries, undo runs a restore that clears history as part of switching documents and then fails. The catch restores the old cursor into the now-empty stack. canUndo remains true and further undo calls can invoke restore with undefined despite a concrete snapshot type.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cursor rollback after a reentrant clear
- confidence: sure

## Nested machine transitions can notify subscribers in reverse order
- where: src/fsm.ts:48 (Machine.send)
- scenario: Two consumers subscribe to a machine. The first sends a follow-up transition from visible to hidden after the initial transition from mounted to visible. The second gets hidden first and then visible, leaving any view it maintains from the delivered next states out of sync with the machine's final hidden state. The same reversal occurs when an onEnter hook sends the follow-up event.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: transition notifications are dispatched recursively
- confidence: sure

## A canceled permission check can reactivate a gesture
- where: src/gesture.ts:104 (Gesture.offer)
- scenario: A custom drag's permits callback delegates to a host check that tears down the drag source but still reports that the target accepts the pane. Teardown cancels the gesture while the check runs. On return, offer creates an active armed state again, and a subsequent release can commit the canceled drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offer does not validate the gesture generation after calling host code
- confidence: sure

## History can record a single transaction twice
- where: src/history.ts:114 (HistoryController.endTransaction)
- scenario: Wire store.subscribe to push serialized snapshots and also wire transaction.begin and transaction.end to history as the concepts guide describes. Use the default history options. One store.transact that edits a pane pushes the final snapshot at transaction.end; the store's queued notification then pushes the same final state again after txnDepth returns to zero. Undo once and the edit stays visible. One transaction should take one undo.
- evidence: read
- severity: medium
- fix: src/guide/09-05-undo.stories.mdx, docs/concepts.md
- size: design
- cause: transaction completion and deferred store notification both record the same change
- confidence: sure

## Layout sees a new parent config with the old published children
- where: src/layout-node-adapter.ts:129 (runStrategyForContainer)
- scenario: With a notify throttle, update a strip's axis from horizontal to vertical and hide a pane before the next publication. Calling the layout helper during that interval gives it the truth config and the still-visible published pane. The layout jumps to the new axis before the store publishes it and can render a combination the host never committed.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: layout combines truth config and published children
- confidence: sure

## A held hide can collapse a container around a child that still renders
- where: src/layout-node-adapter.ts:60 (childToLayoutItem)
- scenario: Put one visible pane inside a nested container, enable collapse to zero, and hide the pane with a lifecycle dwell. The pane still reaches the nested container's layout from published records while the outer layout already sees the container as empty via truth. The pane loses its visible space before the configured hide dwell finishes.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: design
- cause: layout collapse consults truth even when visibility comes from published records
- confidence: sure

## Incoming previews ignore content measurements supplied for the dragged pane
- where: src/layout-node-adapter.ts:156 (runStrategyForContainer)
- scenario: A headless host measures a pane with hints.sizing.w set to content at 140 pixels, then supplies that measurement to runStrategyForContainer while previewing the pane in another strip. The synthesized insertItem has the sizing hints but no natural measurement, so the strip uses its fallback size. After landing, the same measurement map yields 140 pixels through childToLayoutItem.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview projection skips the measurement-aware child adapter
- confidence: sure

## A split preview keeps the target pane's size hints on the outer slot
- where: src/layout-node-adapter.ts:147 (runStrategyForContainer)
- scenario: Preview an incoming split onto a pane with minSize.w of 400 in a 600-pixel fill strip with one flexible sibling. The preview lays out the original pane in the outer strip and keeps its 400-pixel floor there. The committed split replaces that pane with a group which inherits placement but has no size hints. The outer strip can now give the group and sibling 300 pixels each, so the split and the sibling jump on release.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: split preview uses the original pane as the prospective wrapper
- confidence: sure

## The first-tree demo hides a sizing requirement from the chapter's copyable example
- where: src/guide/demos.tsx:17 (FirstTree)
- scenario: Copy the chapter 1.2 example into an app with an ordinary auto-height parent. The example omits the demo's explicit viewport. The zone's two absolutely positioned panes provide no in-flow height, so the zone has no height to measure and clip-visible pane area. The demo displays both panes because it fixes the viewport at 420 by 160.
- evidence: read
- severity: medium
- fix: src/guide/01-02-first-tree.stories.mdx
- size: line
- cause: demo supplies geometry absent from the example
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
src/layout-node-adapter.ts

<!-- done: 14 findings, files read: 12 -->
