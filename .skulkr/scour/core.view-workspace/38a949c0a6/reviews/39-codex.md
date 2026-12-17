## Importing core reads browser storage
- where: src/trace.ts:113 (readInitialConfig)
- scenario: Import the core entry point in a browser with no WINDEASE_TRACE environment or window override → module evaluation accesses localStorage and reads windease.trace. The core boundary requires browser reads to live in an adapter. The documented browser trace switch can be preserved there.
- evidence: read
- severity: low
- fix: src/trace.ts, browser trace adapter and its browser entry point
- size: design
- cause: browser trace initialization in the core module
- confidence: sure

## Top and side seams between the same roots share a drag ID
- where: src/workspace.ts:81 (seamId)
- scenario: A desktop workspace positions a smaller tool palette diagonally over one corner of a larger work area. Their measured boxes overlap on both axes, so the host can declare an x seam and a y seam with the same before and after roots. Arrangement emits two handles with the same ID. Dragging the y handle dispatches to the first seam, so its dy is ignored or its accompanying dx resizes the width. The seam ID must select the axis of the handle that emitted it.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/workspace.test.ts
- size: function
- cause: seam identity omits the axis
- confidence: sure

## Clipping only one frame can erase a seam between fully exposed edges
- where: src/workspace.ts:333 (workspaceAffordanceClip)
- scenario: Side ends at x=200 and Main starts at x=208 with a CSS gap. Side is enclosed in an overflow-hidden frame whose clip ends at 200. Main is directly under the workspace, so its clip spans x=0 to 800. Both root edges are fully visible, but the positive-width intersection of the clip rectangles ends at 200 and skips the gap bridge. The handle at x=202–206 disappears. Applying the same frame clip to Main alone is enough to change whether this seam works even though both roots and facing edges stay visible.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/workspace.test.ts
- size: function
- cause: gap bridging tests overlap of clip frames instead of exposure of root edges
- confidence: sure

## An ignored inline transform can hide the drop target of a fixed pane
- where: src/view-dom.ts:44 (establishesPositionedBlock)
- scenario: Put a fixed drop target inside a wrapper with display:inline and transform:translateX(0), and nest that wrapper in an overflow-hidden static frame. The transform on the ordinary inline box has no effect, so the target is fixed to the viewport and can paint outside the clipping frame. The helper nevertheless reports a containing block for the inline wrapper. DragController then starts applying outer overflow clips and rejects drops on the visible part of the target.
- evidence: read
- severity: medium
- fix: src/view-dom.ts, src/dnd/DragController.ts, src/react/Workspace.tsx
- size: function
- cause: containing block detection ignores whether transforms apply to the element
- confidence: sure

## Composed 3D transforms distort placement geometry after their depth rotations cancel
- where: src/view-dom.ts:234 (linearTransform)
- scenario: In a preserve-3d wrapper with transform:rotate(30deg) rotateY(-60deg), give the nested layout box transform:rotateY(60deg). Its actual screen geometry is a 30-degree planar rotation. The helper discards the z components of both transforms before multiplying them, which leaves a quarter-strength x basis before the planar rotation. The bounding-box correction can match the outer box extent but cannot restore the orientation of both basis vectors. Focus geometry and drop previews projected by elementTransform can then disagree with the visible panes.
- evidence: read
- severity: low
- fix: src/view-dom.ts, src/react/view-dom.test.ts
- size: design
- cause: each matrix is projected to two dimensions before composition
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 5 findings, files read: 7 -->
