## A pointer session can arm a late-release callback after its release listeners are gone
- where: src/gesture-dom.ts:322 (startPointerSession.end)
- scenario: Keep the session for a press, let a pointercancel or window blur end it, then call end(onRelease) during the host's later cleanup. The method accepts the callback and starts a 30-second timer although stopWaiting already removed every listener that could deliver it. The inactive session should ignore the call once it has stopped waiting.
- evidence: read
- severity: low
- fix: src/gesture-dom.ts
- size: function
- cause: detached and still waiting share the same inactive state
- confidence: sure

## An inactive pointer session treats a secondary mouse-button release as its primary release
- where: src/gesture-dom.ts:273 (startPointerSession.onUp)
- scenario: Cancel a mouse drag with Escape while holding both left and right buttons, so pointerDrag arms late click suppression. Release the left button outside the window, then return and release the right button over a control. The final pointerup has button 2 but consumes the late callback as if it were the left release, arming click suppression at the wrong point. A secondary-button pointerup should retire the wait without calling the primary-release handler.
- evidence: read
- severity: low
- fix: src/gesture-dom.ts
- size: line
- cause: primary-button validation only applies to active sessions
- confidence: sure

## The gesture API accepts async commits that can write after cancellation
- where: src/gesture.ts:21 (GestureOptions.commit)
- scenario: A host supplies an async commit that awaits a confirmation and then applies the armed target. Its Promise return type satisfies the declared callback type. Release invokes it, rejects the Promise return synchronously, and reports cancellation, but after confirmation the already-started callback still applies the target outside the gesture's undo transaction.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/react/useGesture.ts
- size: design
- cause: the commit return type admits promises despite the synchronous contract
- confidence: sure

## A resize-locked child withheld by strip capacity freezes an outer seam
- where: src/layout-node-adapter.ts:241 (hasLockedStripDescendant)
- scenario: Place a nested strip beside a sibling in a resizable outer strip. Give the inner strip maxItems: 1, an unlocked first child, and a resize-locked second child. Both children are lifecycle-visible, but the inner layout reports the second child unplaced. The adapter still marks the entire nested strip resize-locked and blocks the outer seam, although resizing the group has no effect on the withheld child.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: descendant lock selection omits strip capacity
- confidence: sure

## Strip drop admission walks nested trees on every hover
- where: src/layout-node-adapter.ts:220 (itemIn)
- scenario: Drag over a strip with two direct panes, one holding a deeply nested sequence of unlocked strips. DragEngine's canAccept projection calls layoutRow for the two direct panes on pointermove, and itemIn descends through the entire nested sequence before strip canAccept checks the count of two. The work grows with descendants while the number of items supplied to canAccept is fixed.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: descendant lock scans run while building hot-path admission items
- confidence: sure

## Two nodes can share one focus transition and both appear focused
- where: src/fsm.ts:213 (Machine ownership assertion)
- scenario: Register two visible nodes in the same store using the same createFocusMachine() result as their focus field, such as when duplicating a node by spreading its record into a new ID. Ownership allows both bindings. Focusing one runs both focus observers, and adoptFocus skips blurring when the previous focus machine is the same object. Both records then read focused while focusedId points to the last observer's node, violating single focus.
- evidence: read
- severity: medium
- fix: src/fsm.ts, src/store/lifecycle.ts
- size: design
- cause: ownership distinguishes stores but permits different node IDs to share a machine
- confidence: sure

## A hand-set grid preview rejects a drop the trial already applied
- where: src/layout-node-adapter.ts:362 (landedPreview)
- scenario: Use a hand-set preview to insert a visible pane from another parent at index 0 of a grid with maxItems: 1 and one resident. The trial accepts the move and its final grid would place the arrival first and leave the resident unplaced. landedPreview adds reorder: false to the already-committed trial row, making grid layout run its incoming-drop capacity check again. It rejects the two-item row and renders the resident instead of the trial's result.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout/grid/strategy.ts
- size: design
- cause: an outcome layout reuses candidate admission semantics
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

<!-- done: 7 findings, files read: 13 -->
