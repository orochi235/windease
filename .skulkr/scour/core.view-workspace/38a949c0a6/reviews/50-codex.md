## A multiline pointer observation target rotated 45 degrees accepts hits in empty corners
- where: src/view-dom.ts:377 (pointInElementBox)
- scenario: Observe pointer position on a wrapping inline element inside a container rotated 45 degrees. A pointer near a line fragment's screen bounding-box corner can be outside the rotated fragment and every other fragment. The absolute-coefficient matrix is singular, so fragmentBoxSize returns undefined and the fallback reports a pointer inside the observed box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounding-box fallback for singular fragment size recovery
- confidence: sure

## Two seams can stall while their shared center still has room to grow
- where: src/workspace.ts:270 (workspaceSizing)
- scenario: Use an 800px flex row with two fixed sidebars and a flexible center. The root seams size the sidebars, the center has a 450px maximum width hint, and a saved layout requests 100px for each sidebar. With initial measurements of 200/400/200, each seam projects its opposite sidebar at 100px and independently raises its own sidebar to 250px. Once the host measures 250/300/250, each seam still computes a 250px sidebar floor. Dragging either sidebar smaller stalls even though growing the center from 300px to 450px would stay within its maximum.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-seam floors use sibling sizes before lower bounds are applied
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 2 findings, files read: 5 -->
