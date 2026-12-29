## Rotated column fragments report a pointer in their empty corners
- where: src/view-dom.ts:441 (pointInElementBox)
- scenario: A block passed to ContainerHost.observePointer spans two CSS columns inside a wrapper rotated 45 degrees. A descendant captures the pointer during a drag, and the pointer moves out of the painted fragment into an empty corner of its bounding box. The captured move still bubbles to the observed block and reports a layout pointer. At 45 degrees the size solver is singular, its fallback only handles ordinary inlines, and this branch accepts the whole bounding box.
- evidence: read
- severity: low
- size: function
- cause: singular fragment size fallback accepts bounding boxes
- confidence: sure

## Dragging a sidebar away from the center moves both sidebars
- where: src/workspace.ts:701 (scaledSiblings)
- scenario: In an 800px row with a 450px maximum on the flexible center and saved widths of 100px on both sidebars, arrange draws 175px on each side. Drag the left seam 25px to the right. Dispatch saves 200px for the left and leaves the right's saved 100px in place. Arrange then distributes the required 350px in a 2:1 ratio, drawing about 233px and 117px. The left should reach 200px and the right should hold at 175px.
- evidence: read
- severity: medium
- size: function
- cause: sibling writes preserve shrink adjustments only
- confidence: sure

## Dragging one sidebar moves its resize-locked sibling
- where: src/workspace.ts:701 (scaledSiblings)
- scenario: A 500px row has a 100px minimum on its flexible center, two 200px saved sidebar widths, and a resize lock on the right sidebar. Narrow the viewport to 400px, so the sidebars draw at 150px apiece. Drag the left seam 10px left. Dispatch writes 140px on the left and leaves the locked right sidebar's 200px saved width. The next arrange scales those two requests into 300px, drawing the locked right sidebar at about 176px and the left near 124px. The right should hold at 150px while the left moves to 140px.
- evidence: read
- severity: medium
- size: design
- cause: shared budget refits locked sibling from its saved width
- confidence: sure

## CSS motion-path rotation is lost when mapping pointer coordinates
- where: src/view-dom.ts:292 (linearTransform)
- scenario: A container rides a diagonal CSS offset-path with the default offset-rotate of auto. Its visible axes are rotated with the path, but the computed transform, scale, and rotate properties can all be none. Mapping a pointer along the container's drawn horizontal edge through cssBoxTransform gives a changing local y because the code treats the rotated bounding box as axis-aligned.
- evidence: read
- severity: low
- size: function
- cause: motion-path rotation omitted from matrix
- confidence: sure

## Files read

src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 4 findings, files read: 3 -->
