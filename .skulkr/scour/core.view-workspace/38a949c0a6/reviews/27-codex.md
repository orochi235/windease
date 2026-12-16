## Importing core tracing reads browser globals and storage
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import the headless core from a browser or worker with no explicit trace configuration. Module initialization probes window and reads localStorage when available, despite the core boundary prohibiting browser platform reads. Browser startup configuration belongs in an adapter.
- evidence: read
- severity: low
- fix: src/trace-dom.ts, package.json
- size: design
- cause: browser configuration runs as a core module side effect
- confidence: sure

## A transformed frame drops its child's own scale when mapping the child's box
- where: src/view-dom.ts:434 (contentRectMapper.mapElement)
- scenario: Put a 100×40 child with `transform: scale(2)` inside a frame rotated 90 degrees. The inverse frame gets the child's center right, but the returned rectangle is 100×40 instead of 200×80 in frame coordinates. The flow split preview and workspace measurements use this path, so their geometry misses the drawn edges. The axis-aligned frame path preserves the child's scale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the rotated-frame branch uses the child’s untransformed dimensions
- confidence: sure

## Fit reports a zoom for frames that are still display-none
- where: src/view-dom.ts:333 (contentBoxSize)
- scenario: Attach width-fit to an inactive tab's `display: none` frame with a fractional declared width of 300.25px and a 300px design viewport. The zero client width is treated as a 300px scrollbar, leaving 0.25px of supposed content. The first callback reports a scale of 1/1200 in place of the unmeasured identity view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a nonexistent layout box is inferred from declared CSS dimensions
- confidence: sure

## A responsive pair of roots can emit a handle that dispatches to the wrong seam
- where: src/workspace.ts:83 (seamId)
- scenario: Declare an x seam and a y seam for the same two roots and use CSS to lay them side by side at wide widths and stack them at narrow widths. In the narrow layout the x seam has no cross-axis overlap and only the y handle renders. Both seams have the same ID. Dragging the y handle finds the x declaration first and returns without resizing. Bury checks resolve the same wrong declaration.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: the seam lookup key omits the axis
- confidence: sure

## A fully clipped resize seam remains eligible for dispatch and hiding
- where: src/workspace.ts:349 (canCommitWorkspaceBury)
- scenario: Arm a workspace seam's hide gesture and scroll an overflow ancestor so the seam moves outside its clip while both roots retain their measured extents. Normal seam geometry, dispatch, and bury validation still use the full rectangles. A caller can continue resizing by the stale id, or receive permission to hide on release, after the handle is out of view. Reveal validation already rejects a fully clipped handle in the same input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize gesture validation ignores the visible clips
- confidence: sure

## A resize lock on an unrelated hidden root can block a reveal
- where: src/workspace.ts:134 (resizeLocked)
- scenario: Two independently hideable roots share the right edge of a full-height sidebar. Both seams size the sidebar's width, and both right-hand roots are hidden. Lock one hidden root against resizing. The other root loses its reveal handle because the reveal check sees the locked hidden sibling. Showing the unlocked root changes the sidebar and the root being shown. The locked sibling stays hidden and holds no edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the reveal lock check includes hidden neighbors outside the active seam
- confidence: sure

## Nested 3D rotations lose the coupling between the screen axes
- where: src/view-dom.ts:205 (linearTransform)
- scenario: Put a drop target with `rotateX(30deg)` inside a `transform-style: preserve-3d` wrapper rotated by `rotateY(30deg)`. The child's vertical motion produces depth, which the parent's rotation turns into horizontal motion. The helper strips depth from each matrix before multiplying, so it reports an axis-aligned transform and maps a pointer to the wrong target-local coordinates. Measuring the bounding box supplies total extents but cannot recover the lost shear.
- evidence: read
- severity: low
- fix:
- size: design
- cause: 3D transforms are projected before composition
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 6 -->
