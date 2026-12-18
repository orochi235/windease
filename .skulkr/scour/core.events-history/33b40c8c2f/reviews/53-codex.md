## Undo resets its cursor when store event delivery throws after a successful restore
- where: src/history.ts:135 (HistoryController.visit)
- scenario: Use the documented in-place deserialize callback for undo. A listener reacts to the restored node's registration by updating its metadata, and a metadata listener keeps toggling it. The store stops the feedback loop with event-loop after committing hydration and the listener changes. History catches that error and restores the old cursor even though the live store has already moved off that entry. The cursor should reflect the committed restore, while a restore that fails before commit should keep the old cursor.
- evidence: read
- severity: low
- fix: src/store/transaction.ts, src/snapshot/deserialize.ts
- size: design
- cause: restore errors do not distinguish rollback from post-commit failure
- confidence: sure

## Gesture commit accepts async functions that can act after cancellation
- where: src/gesture.ts:21 (GestureOptions.commit)
- scenario: Implement a custom drop with commit: async target => { await permission; store.moveNode(target.id, parent); }. This typechecks because commit returns unknown. release invokes the callback and throws a synchronous-callback error, then ends as canceled. When permission resolves the move still runs outside the gesture and its undo boundary. The synchronous callback constraint should reject this implementation at the call site.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: unconstrained callback return type
- confidence: sure

## Ending a pointer session again cannot cancel its pending release callback
- where: src/gesture-dom.ts:322 (startPointerSession.end)
- scenario: A custom grip ends an active session with end(afterRelease) after Escape to consume the release, then unmounts and calls end() as documented for teardown. active is already false, so end() leaves the release listeners, timeout, and callback in place. Releasing during the next 30 seconds still invokes the unmounted grip's callback. Calling end() without a callback should clear an outstanding wait.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: cleanup is conditional on active instead of a pending wait
- confidence: sure

## A late pen release stops following the primary button during a chord
- where: src/gesture-dom.ts:208 (startPointerSession.detach)
- scenario: Start a pen drag, hold the barrel button while the tip is down, and press Escape. The React drag grip requests a late release to suppress its click. Lifting the tip while the barrel button remains down reports button 0 on pointermove, the edge this function recognizes when active. detach has removed that listener, so afterRelease misses the tip release and can instead fire when the barrel button produces the final pointerup.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: late release omits chord detection through pointermove
- confidence: sure

## One focus machine can register under two node IDs in the same store
- where: src/fsm.ts:213 (Machine assert owner)
- scenario: Use createNode with focus enabled, then register a second pane made by spreading its record and overriding the ID. Both are valid Node values. Show both and call focusNode on the first. Both records have the same focused machine and both observer bindings adopt focus. The second observer can replace focusedId with the second pane even though the request named the first, and both machines report focused. Independent node IDs should have independent focus state or registration should reject the shared machine.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: machine ownership distinguishes stores but allows different nodes to share a capability
- confidence: sure

## A capacity-withheld nested pane disables the outer resize seam
- where: src/layout-node-adapter.ts:257 (hasLockedStripDescendant)
- scenario: Put two visible panes in an inner strip with maxItems: 1 and lock resize on the second pane. The inner strip puts the second pane in unplaced. The outer strip still treats it as drawn because selection.members applies wrapper and host filters but ignores the strip's capacity. It leaves the outer seam unable to resize the inner strip even though the locked pane has no drawn extent to change. The same overblocking occurs with overflowMode: 'unplaced' when the size budget withholds the locked pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/placed.ts
- size: design
- cause: nested lock projection does not apply strip placement admission
- confidence: sure

## An assigned-page change leaves a stale inherited resize lock in the outer host
- where: src/layout-node-adapter.ts:277 (stripResizeDependency)
- scenario: Put a resize-locked leaf on the active page of a nested pageStrategy(stripStrategy) container and read the outer strip layout. Change only the leaf's placement.page with patchPlacement so it moves to an inactive page. hasLockedStripDescendant now gives a different answer, but the outer host's placement-change handler only invalidates for its own node or direct children, bypassing the resize dependency. The cached seam still shows the old restrictions until an unrelated layout invalidation.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: changes to nested page membership do not invalidate inherited locks
- confidence: sure

## Hover acceptance walks descendants outside the candidate item list
- where: src/layout-node-adapter.ts:216 (itemIn)
- scenario: Hover a dragged pane over a strip with two direct children, one of which contains a large nested strip tree. DragEngine's itemsIn builds the canAccept arguments via layoutRow. The adapter walks every visible descendant in the nested strips if none is resize-locked, on each acceptance check. The acceptance cost grows with subtree size while the actual candidate item list stays at three. The pointermove path needs cached lock information or another way to avoid this traversal.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: recursive layout lock projection runs in pointermove admission
- confidence: sure

## Tear acceptance restores the source measurement that its caller omitted
- where: src/layout-node-adapter.ts:297 (measuredPreviewSize)
- scenario: Tear a tab with content sizing from a mounted stack into its floating ancestor. The drag acceptance path returns undefined from its measurement reader for the torn item so that acceptance can use the size it floats at. The adapter interprets that response as a cache miss and reads the old stack host's measurement, giving an extent-sensitive canAccept a different size from the one requested for the tear.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: missing measurement and explicitly omitted measurement share a fallback
- confidence: sure

## Layout can cache unlocked nested seams after lock suspension ends
- where: src/layout-node-adapter.ts:198 (stripOver)
- scenario: A host uses withLocksSuspended for an imperative rearrangement and reads the outer host's layout inside that callback after the change. A nested pane has a resize lock. With locks suspended, stripOver skips the inherited lock calculation and the host caches an unrestricted seam. Exiting withLocksSuspended does not invalidate that cache. A later layout read outside the callback still shows the seam travel that dispatch will refuse.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts, src/store/store.ts
- size: design
- cause: host cache ignores the lifetime of lock suspension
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

<!-- done: 10 findings, files read: 13 -->
