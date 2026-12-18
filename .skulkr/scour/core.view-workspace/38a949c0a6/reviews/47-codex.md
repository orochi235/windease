## Core tracing reads browser globals at import time
- where: src/trace.ts:128 (readInitialConfig)
- scenario: Import the core in an ordinary browser with no WINDEASE_TRACE configured → module initialization checks window and reads localStorage, although the core must leave DOM access to adapters.
- evidence: read
- severity: low
- fix:
- size: design
- cause: browser trace bootstrap lives in core
- confidence: sure

## Two workspace seams between the same roots dispatch to the first seam
- where: src/workspace.ts:81 (seamId)
- scenario: Declare both x and y seams between two overlapping workspace roots with positive cross-axis overlap → arrangement emits two handles with the same ID, and a y-handle drag resolves the first x seam and reads dx instead of resizing height.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam identity omits the axis
- confidence: sure

## A destroyed workspace neighbor stops the surviving root from filling its row
- where: src/workspace.ts:287 (workspaceSizing)
- scenario: Drag a sidebar to 260px, hide the main root, then destroy that hidden root through its lifecycle while its WorkspaceRoot stays mounted → the sidebar initially fills the row, then snaps back to 260px even though arrangement still marks the main root hidden and its box stays out of layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: root state treats destroyed as hidden but fill detection only checks hidden
- confidence: sure

## The rendered seam range ignores unmeasured writes that already constrain dispatch
- where: src/workspace.ts:600 (arrangeWorkspace)
- scenario: Use the three-root row from the shared-center resize test, with 200px sidebars, a 400px center and a 200px center minimum. Grow the left sidebar by 150px and keep the old measurements for the next arrangement → the right handle still reports 200px of expansion, although dispatch can grow it only 50px. A key move can reach the live stop while the handle still reports room to move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arrangement and dispatch use different shared-center budget calculations
- confidence: sure

## A held workspace seam can switch which root it resizes
- where: src/workspace.ts:487 (seamAffordance)
- scenario: Begin dragging an x seam that sizes the left root, then let a responsive Workspace render change the seam to `sizes: 'after'` while the pointer is held → the ID, kind and `affects` remain identical, so AffordanceHandle continues the old press and its next move writes the right root's size. Changing the sized root should invalidate the held gesture.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: held gesture identity omits the sized root
- confidence: sure

## Nested 3D transforms lose their depth component before pointer conversion
- where: src/view-dom.ts:245 (linearTransform)
- scenario: Use a pointer-aware container inside a preserve-3d wrapper with `rotateY(45deg)` on the container and `rotateX(45deg)` on the wrapper, without perspective → the first rotation moves local x into z, and the second moves some of that z into screen y. The helper discards z before composing the second rotation, so the recovered frame has no shear; layout pointer coordinates are wrong and empty corners of the screen bounding box count as hits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: each ancestor transform is projected to two dimensions before composition
- confidence: sure

## Pointer hit testing counts the gaps between inline fragments as inside the element
- where: src/view-dom.ts:409 (pointInElementBox)
- scenario: Bind ContainerHost pointer observation to an inline element that wraps onto a second line with a shorter final fragment → a pointer beside that short fragment, within the union bounding rectangle, sets a layout pointer even though it hits neither fragment. For an unrotated element the function returns true immediately after the union check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: axis-aligned hit test uses the union rectangle for fragmented boxes
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 7 findings, files read: 5 -->
