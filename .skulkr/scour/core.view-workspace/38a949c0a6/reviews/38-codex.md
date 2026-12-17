## Importing the core reads browser storage
- where: src/trace.ts:134 (readInitialConfig)
- scenario: Import the core in a browser with no trace override → module evaluation reads `localStorage` directly, crossing the core's DOM boundary. Browser trace initialization belongs in a browser adapter, with core tracing still configurable without browser APIs.
- evidence: read
- severity: low
- fix: src/trace.ts, browser adapter entry point
- size: design
- cause: browser configuration in core module initialization
- confidence: sure

## Seams on different axes for the same root pair dispatch to the first seam
- where: src/workspace.ts:81 (seamId), src/workspace.ts:602 (dispatchWorkspaceSeam)
- scenario: Declare both an x and y seam for the same two diagonally arranged roots whose rectangles overlap on both axes → both handles get the same ID. Drag the y handle and dispatch selects the x seam, so the vertical drag does nothing or writes width from its incidental horizontal travel. Bury validation also resolves the first seam by that ID.
- evidence: read
- severity: medium
- size: function
- cause: seam identity omits axis
- confidence: sure

## Separate overflow frames can make a zero-width pane impossible to reopen by dragging
- where: src/workspace.ts:342 (workspaceAffordanceClip)
- scenario: Put a sidebar and its flexible neighbor in adjacent overflow-hidden frames. With a zero floor and default overshoot, drag the sidebar to zero until its host frame measures zero width. The sidebar is still visible and `resolveSeam` accepts that endpoint, but the zero-width clip returns a zero-width intersection, removing the handle and rejecting further dispatch. A collapsed endpoint on the visible seam edge needs to retain a handle so it can grow again.
- evidence: read
- severity: medium
- size: function
- cause: an exposed zero-width endpoint is treated as fully clipped
- confidence: sure

## Rollback state capture omits pending removals
- where: src/test-utils/store-state.ts:38 (captureStoreState)
- scenario: On a throttled store with a notification window, unregister a published node and capture state before its deletion publishes. The node is still in published state and `getPending(id)` reports its removal episode, but truth no longer contains the ID. The capture drops the episode, so a rollback test comparing captures cannot detect changes to that pending removal.
- evidence: read
- severity: low
- size: line
- cause: pending IDs enumerated from truth only
- confidence: sure

## Nested 3D rotations lose shear in pointer coordinate conversion
- where: src/view-dom.ts:253 (linearTransform)
- scenario: Put a drop target in a `transform-style: preserve-3d` frame rotated around X, and rotate the target around Y. The child rotation sends part of its local x axis into z, and the parent rotation then sends part of that z into screen y. The composed 2-by-2 matrix drops z at each step, so `layoutPointIn` returns the wrong local y for a pointer moved along the target's x axis. Scaling the result by the measured bounds cannot restore that cross-axis term.
- evidence: read
- severity: low
- size: design
- cause: 3D matrices reduced to two dimensions before composition
- confidence: sure

## Rotated content mapping counts an SVG viewBox scale twice
- where: src/view-dom.ts:484 (contentRectMapper)
- scenario: Map an inline SVG pane with CSS dimensions 200 by 100 and `viewBox="0 0 100 50"` inside a rotated flow frame, as when sizing the split preview over custom SVG chrome. The rotated branch takes the SVG's CSS border-box dimensions and multiplies them by a matrix from `getScreenCTM()` that already maps viewBox units at twice CSS scale. The local preview box becomes 400 by 200 instead of 200 by 100.
- evidence: read
- severity: low
- size: function
- cause: CSS border-box size passed to a viewBox coordinate transform
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 7 -->
