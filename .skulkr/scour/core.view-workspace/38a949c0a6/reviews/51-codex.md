## A 45-degree rotated multiline pointer target accepts points outside its fragments
- where: src/view-dom.ts:394 (pointInElementBox)
- scenario: A headless host binds a wrapping inline target with `observePointer(el)`. The pointer stays still while the target's parent rotates to 45 degrees. On a frame where the last sampled pointer lies in a fragment's bounding-box corner outside the drawn fragment, the fragment size solve is singular and the hit test returns true. The host can still supply a layout pointer to a pointer-sensitive strategy when the sample should be rejected.
- evidence: read
- severity: medium
- size: design
- cause: singular fragment size reconstruction falls back to an axis-aligned hit
- confidence: sure

## A hidden SVG fit frame can report available space before it is rendered
- where: src/view-dom.ts:443 (contentBoxSize)
- scenario: A host uses the documented `observeFit` adapter with an SVG group as its frame, while the surrounding SVG is hidden by a display:none ancestor. In browsers that return a geometry box from `getBBox()` for hidden SVG graphics, the initial report fits to that box even though the frame has no displayed area. It should report an unmeasured identity view until the frame participates in layout.
- evidence: read
- severity: low
- size: function
- cause: SVG measurement precedes the check for a rendered box
- confidence: likely

## A sidebar seam moves farther than the pointer after a workspace has shrunk
- where: src/workspace.ts:725 (dispatchWorkspaceSeam), src/workspace.ts:341 (workspaceSizing)
- scenario: A row is 800px wide, the flexible center has a 200px minimum, and the two sidebars have saved widths of 350px each. The shared budget displays them at 300px each. Drag the left seam 20px left. Dispatch starts at the displayed 300px and saves 280px, but arrangement scales the saved widths 280 and 350 into the 600px budget again. The left pane ends at about 267px and the right grows to about 333px. The dragged seam should reach 280px, with the flexible center taking the room released by the drag.
- evidence: read
- severity: medium
- size: design
- cause: a target in projected coordinates is saved as input to another proportional projection
- confidence: sure

## A shared center can be shrunk below its floor when both sidebars respond to its ceiling
- where: src/workspace.ts:363 (workspaceSizing), src/workspace.ts:649 (arrangeWorkspace)
- scenario: In a 900px row measured at 300px per root, restore sidebar widths of 350px each with the flexible center bounded to 125–150px. The group accepts both tentative widths of 350px. Each seam then independently raises its own sidebar to 400px, using the opposite sidebar's tentative 350px to calculate the center's 150px ceiling. The combined 800px of sidebar widths leaves only 100px for the center. A feasible result such as 375/150/375 respects the bounds without charging both sidebars for the same 50px.
- evidence: read
- severity: medium
- size: design
- cause: the shared projection reserves the center floor but applies its ceiling independently per seam
- confidence: sure

## One constrained sidebar consumes shared room it cannot actually use
- where: src/workspace.ts:341 (workspaceSizing)
- scenario: An 800px top row has 200px sidebars and a flexible 400px center with a 200px minimum. The left sidebar also borders a flexible root below the center, whose own minimum prevents the left sidebar from growing past 200px. Restore saved widths of 400px on both sidebars. The top-row projection gives 300px to each, then the extra seam holds the left sidebar at 200px. The right sidebar still renders at 300px, with 100px of room left unused by the projection. It should reach its saved 400px while the center keeps its 200px minimum.
- evidence: read
- severity: medium
- size: design
- cause: shared allocation uses node hints before applying limits from other adjacent seams
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 5 findings, files read: 5 -->
