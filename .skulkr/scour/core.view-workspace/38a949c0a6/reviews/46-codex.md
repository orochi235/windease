## Importing core reads browser storage for trace configuration
- where: src/trace.ts:128 (readInitialConfig)
- scenario: A browser app imports the core entry point with no environment override → module initialization probes window and reads localStorage, although the core boundary reserves browser reads for adapters. Runtime trace configuration can be supplied from the adapter.
- evidence: read
- severity: low
- fix: src/index.ts, src/trace-dom.ts
- size: function
- cause: browser configuration in core module initialization
- confidence: sure

## Nested 3D rotations lose depth before they can cancel
- where: src/view-dom.ts:245 (linearTransform)
- scenario: A container in a preserve-3d scene has transform: rotateY(-45deg) and its parent has transform: rotateY(45deg). Add an ancestor rotated in-plane by 30deg. The browser cancels the two Y rotations before the final rotation. The code multiplies their flattened 2D matrices and keeps a horizontal factor of 0.5. Correcting the final bounding box width and height independently cannot restore the actual edge directions, so layoutContentPointIn gives the wrong local coordinates to a drop preview.
- evidence: read
- severity: low
- fix:
- size: design
- cause: dropping the Z components before composing ancestors
- confidence: sure

## Rotated multiline flow children are measured as single rectangles
- where: src/view-dom.ts:530 (contentRectMapper.mapElement)
- scenario: Use CSS to give a flow container's data-node wrapper display: inline, let its text wrap, and rotate the container by 30deg. For lines of different lengths, the union of the rotated fragment bounds has a different center from the projection of the unrotated union. mapElement treats the rotated union center as the center of one box and applies offsetWidth and offsetHeight to it, so Container draws the split-drop preview over a shifted rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: treating a fragmented inline box as one affine rectangle
- confidence: likely

## Changing the sized side can redirect a drag already in progress
- where: src/workspace.ts:81 (seamId)
- scenario: Start dragging an x seam that sizes the left sidebar, then change the same seam to sizes: 'after' while switching which root flexes. Both versions emit the same ID, kind, and affected root list, so the React press guard accepts the next move. liveResizeSeam resolves the new declaration and the old gesture writes the right root's width. The changed sizing target should invalidate the held gesture.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/AffordanceHandle.tsx
- size: function
- cause: drag identity omits the sizing target
- confidence: sure

## A second axis for the same root pair dispatches to the first seam
- where: src/workspace.ts:457 (liveResizeSeam)
- scenario: Place two overlapping corner panes with 20 pixels of overlap on both axes and declare an x and a y seam for the same before and after roots. The arranger emits both handles with the same ID. A typed vertical drag for the second handle resolves the first seam and reads dx, so it either does nothing or changes width instead of height.
- evidence: read
- severity: low
- fix:
- size: function
- cause: affordance IDs omit the axis
- confidence: sure

## Shared-center seams advertise travel that dispatch has already ruled out
- where: src/workspace.ts:600 (arrangeWorkspace)
- scenario: With sidebar widths of 200 each and a flexible center of 400 with a 200 minimum, grow the left sidebar to 350 and the right sidebar to 250 before remeasurement, as in the shared-center dispatch test. A fresh arrangement using the same measurements still advertises a left maximum of 400 and atMax false. Dispatch already clamps the left at 350. A renderer using the advertised bounds can present a working-looking End key and an incorrect accessible range until it supplies new measurements.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only dispatch projects peer writes onto shared geometry
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 5 -->
