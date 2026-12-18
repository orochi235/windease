## Importing core tracing reads browser storage
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import core in a browser without WINDEASE_TRACE configured. Module initialization reads window and calls localStorage.getItem before the caller uses tracing. Core imports should leave browser configuration reads to an adapter, while still supporting the documented storage switch through that adapter.
- evidence: read
- severity: low
- fix: src/trace.ts, src/react/index.ts
- size: design
- cause: browser configuration runs in a core module initializer
- confidence: sure

## A synchronous RAF setup failure leaves a turn listener subscribed
- where: src/turn-dom.ts:32 (driveWithRaf)
- scenario: In a headless host, register a timed turn and call driveWithRaf without a frame scheduler. Setup subscribes and then throws on its initial requestAnimationFrame call. The caller receives no disposer, and the store keeps a listener that throws again on later turns. Failed setup should leave no subscription.
- evidence: read
- severity: low
- size: function
- cause: subscription precedes fallible setup
- confidence: sure

## Nested 3D rotations give drop targets an incorrect local coordinate system
- where: src/view-dom.ts:245 (linearTransform)
- scenario: A target rotated 60 degrees around Y sits under an ancestor rotated 60 degrees around X with transform-style: preserve-3d. The child's X direction acquires a screen Y component through the Z axis, but the adapter drops each transform's Z terms before composing. It then treats the resulting frame as axis-aligned, so layoutContentPointIn sends the wrong cursor position to drop intent and pointInElementBox can accept an empty corner of the projected box.
- evidence: read
- severity: low
- size: design
- cause: 3D transforms are flattened before multiplication
- confidence: sure

## Fit stops updating when the measured frame has a different window with its own observer
- where: src/view-dom.ts:489 (observeFit)
- scenario: A host loads a ResizeObserver polyfill in a same-origin iframe and passes an element from that iframe to observeFit running in a parent without ResizeObserver. The adapter emits the initial fit and returns a no-op teardown, so later frame resizes are ignored despite the frame's window providing an observer.
- evidence: read
- severity: low
- size: line
- cause: observer resolved from the module realm
- confidence: sure

## Seams with the same endpoints share an ID even when their axes differ
- where: src/workspace.ts:81 (seamId)
- scenario: A workspace with two partially overlapping roots declares an X and a Y seam for the same ordered pair. Both handles have positive cross-axis extent and arrangeWorkspace emits both with the same ID. Dragging the Y handle dispatches to the first seam in the list, so an X seam listed first consumes the event and the Y size is never written.
- evidence: read
- severity: low
- size: design
- cause: seam identity omits the axis and sizing direction
- confidence: sure

## Shared-center seams advertise travel that live dispatch already rules out
- where: src/workspace.ts:600 (arrangeWorkspace)
- scenario: Use the three-pane workspace from the shared-center dispatch test, with widths 200/400/200 and a 200px center floor. Grow the left pane to 350 and call arrangeWorkspace before the host updates rects. The right handle still advertises a minimum before-width of 200, implying the right pane can grow to 400. Live dispatch projects the left write, so the right pane can only reach 250. The reported range and bury edge should reflect the same available space as dispatch.
- evidence: read
- severity: medium
- size: function
- cause: only dispatch projects pending sibling size changes
- confidence: sure

## Repeated sidebar drags can consume the center pane's reserved minimum
- where: src/workspace.ts:314 (workspaceSizing)
- scenario: Start with measured widths 200/400/200 and a 200px center floor. Before remeasurement, shrink the right pane to 100, then grow the left pane to 500 using the freed space. Both writes fit. Now grow the right pane by 10. The projection caps the left pane's saved 500 at its original measured limit of 400 before calculating its delta, so it credits the center with 100 extra pixels and allows the write. The resulting 500/190/110 split violates the center floor.
- evidence: read
- severity: medium
- size: function
- cause: pending writes are clamped against budgets that omit other pending writes
- confidence: sure

## Slotted targets under closed shadow roots lose the transform of their slot wrapper
- where: src/view-dom.ts:18 (composedParent)
- scenario: Put a light-DOM drop target in a closed shadow host whose slot is wrapped in an element with scaleX(-1). The target's assignedSlot accessor is null for the closed tree, so the geometry walk jumps straight to the host and misses the reflection. Bounding widths cannot recover its sign, and layoutContentPointIn measures X from the visible left instead of the visible right.
- evidence: read
- severity: low
- size: design
- cause: composed ancestry falls back to light-DOM ancestry for closed slots
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 8 findings, files read: 5 -->
