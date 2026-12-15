## Restoring a pre-existing emit spy silently disables active recorders
- where: src/test-utils/record-events.ts:35 (recordEvents)
- scenario: Follow the spy-before-recorder setup in record-events.test.ts, restore the spy while the first recorder is still active, then register a node before starting another recorder. The restore replaces the forwarding method, so the first recorder misses that registration even though stop() was never called.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: design
- cause: capture installed through a restorable method replacement
- confidence: sure

## Importing core reads browser globals to configure tracing
- where: src/trace.ts:107 (readInitialConfig)
- scenario: Import core in a browser with no WINDEASE_TRACE environment override. Module initialization probes window and can read localStorage immediately, crossing the core-to-DOM-adapter boundary even when the app never calls trace.
- evidence: read
- severity: low
- fix: src/trace-dom.ts, package.json
- size: design
- cause: browser trace discovery runs in a core module initializer
- confidence: sure

## Rotated ancestors distort measured workspace root rectangles
- where: src/view-dom.ts:318 (contentRectMapper)
- scenario: Put a two-column Workspace in an ancestor with CSS rotate: 90deg. A 200 × 400 sidebar becomes a 400 × 200 screen bounding rectangle. Workspace's measure() passes that rectangle through this mapper, which independently divides each screen axis and cannot swap them back. The seam is laid out from incorrect root extents and coordinates instead of the original columns.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/Container.tsx
- size: design
- cause: independent scale division of projected bounds
- confidence: sure

## Nested 3D rotations lose depth before the next ancestor can use it
- where: src/view-dom.ts:180 (linearTransform)
- scenario: Put a drop target with rotateY(45deg) inside an ancestor with rotateX(45deg) and transform-style: preserve-3d. Moving right in the target changes screen Y because the ancestor turns the depth from the inner rotation into vertical displacement. The helper calculates b = 0 and takes its axis-aligned shortcut, so a rightward move in the target also changes the inferred local Y coordinate.
- evidence: read
- severity: low
- fix:
- size: design
- cause: truncation to a 2D matrix before composition
- confidence: sure

## A reflected SVG drop target uses the enclosing HTML box for pointer conversion
- where: src/view-dom.ts:223 (elementTransform)
- scenario: Register an SVG group as a floating drop target through DragController.registerDropTarget, which accepts Element, and reflect the group with transform: scaleX(-1). Its width and height are auto and it has no offsetWidth or offsetHeight. The reflected path computes bounds from undefined dimensions, yielding a non-finite origin. layoutPointIn falls back to the enclosing HTMLElement's scale and reflection, so a drop on the group's visual left is placed on its local left instead of its local right.
- evidence: read
- severity: low
- fix:
- size: design
- cause: HTML border-box metrics used for SVG transform origins
- confidence: sure

## Drop points inherit rounded fractional border offsets
- where: src/view-dom.ts:274 (layoutPointIn)
- scenario: Use a drop target with a 1.5 CSS pixel border on a 2× device pixel ratio display, where the border occupies three device pixels. The inverse transform recovers a fractional local coordinate, but subtracting integer clientLeft/clientTop moves the content origin by half a CSS pixel. Floating a pane at the inside border writes an offset from zero. contentRectMapper makes the same rounding error for measured workspace rectangles.
- evidence: read
- severity: low
- fix:
- size: function
- cause: integer client offsets used with fractional layout coordinates
- confidence: sure

## Seams between the same roots on different axes share a dispatch ID
- where: src/workspace.ts:81 (seamId)
- scenario: Declare horizontal and vertical seams for the same two partially overlapping root boxes in a corner layout. Both have positive cross-axis overlap and arrangeWorkspace emits both with the same ID. Drag the second handle with its own axis delta. Dispatch and bury validation find the first declaration, so the second can stall or affect the first declaration's dimension.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affordance identity omits the axis
- confidence: sure

## Offscreen anchors can leave a reveal handle on a clipping edge
- where: src/workspace.ts:372 (revealAffordance)
- scenario: In a scrollable Workspace, hide a sidebar with its seam, then scroll the visible neighbor fully out of the clip along the seam axis. Workspace's measurement retains that neighbor with zero extent on the clipped axis. The reveal code still draws a full-thickness handle against the zero-width or zero-height rect. The handle remains clickable at the clipping edge even though its anchor is out of view.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clipped anchor extents are accepted as a visible edge
- confidence: sure

<!-- src/throttle.ts is absent at the frozen commit. Git records that it was split into src/throttle/. -->

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 8 findings, files read: 6 -->
