## A rotated multiline element reports the pointer inside empty corners
- where: src/view-dom.ts:394 (pointInElementBox)
- scenario: A host observes the pointer on a multiline inline element inside a wrapper rotated 45 degrees. A point in a line fragment's screen bounding-box corner is outside the rotated fragment, but the host publishes it as an inside pointer. At 45 degrees the absolute-coefficient matrix cannot recover the fragment dimensions, and the fallback accepts the whole bounding box.
- evidence: read
- severity: low
- fix:
- size: design
- cause: singular fragment measurement falls back to the entire bounding box
- confidence: sure

## Inline progress elements lose their measured size and transform
- where: src/view-dom.ts:66 (isOrdinaryInline)
- scenario: Use an ordinary inline HTML progress element with a declared width and scale transform as the DOM element passed to observeFit or the coordinate adapters. It is a replaced element with a real box, but the selector classifies it as an ordinary inline. The initial fit is calculated from zero and the transform walk skips its scale, even though the browser applies it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete enumeration of replaced inline elements
- confidence: likely

## Two sidebars with a capped shared center get false minimum drag limits
- where: src/workspace.ts:354 (workspaceSizing)
- scenario: In an 800px row, two sidebar seams size the left and right roots around a flexible center capped at 400px. Both sidebars request 100px through hints.size and the measured row is 200/400/200. The shared budget retains both 100px requests. Each seam then assumes the opposite sidebar will be 100px and independently computes a 300px minimum, so arrangeWorkspace draws both sidebars at 300px. Even after measuring 300/200/300, both seams refuse to shrink. Either sidebar could shrink to 100px with the other at 300px and the center at its 400px cap.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared sizes account for the flexible pane's floor but project its ceiling against requests that are never drawn
- confidence: sure

## Dragging one clamped sidebar silently grows the other sidebar
- where: src/workspace.ts:725 (dispatchWorkspaceSeam), src/workspace.ts:331 (workspaceSizing)
- scenario: An 800px row has a center with a 200px floor and two sidebars each requesting 350px. The workspace draws them at 300px apiece. Drag the left seam 10px inward. Dispatch starts at the drawn 300px and stores 290px for the left, but the next arrangement redistributes the 600px budget using requests of 290px and 350px. The left sidebar ends up narrower than 290px, and the right grows past 300px. The left seam is supposed to resize the left sidebar against the flexible center, so the right sidebar should stay at 300px and the center should gain 10px.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dispatch starts from projected sizes but the next projection reapplies untouched sidebars' latent requests
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 4 findings, files read: 5 -->
