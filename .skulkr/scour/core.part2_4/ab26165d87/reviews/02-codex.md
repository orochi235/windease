## Saving one sidebar makes its equally wide fixed-width neighbor disappear from the shared budget
- where: src/workspace-sizes.ts:70 (unsavedExtent)
- scenario: Two 200px fixed-width sidebars stack on the left of a flexible center, and a 200px fixed-width dock sits on the right. The center measures 400px and has a 300px floor. Drag the upper sidebar down to 100px, then grow the right dock before another measurement. The solver gives the left column only 100px because the lower sidebar has no saved size and measured the same width as the upper one. It permits a 400px dock, leaving 200px for the center in the host's layout. The lower sidebar still occupies 200px, so the dock should stop at 300px. Fixed CSS widths before the first drag are the setup documented in README.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: equal measured widths are treated as proof that unsaved roots stretch with a saved root
- confidence: sure

## An already overfull row stops a shared sidebar growing even when its growth takes no extra space there
- where: src/workspace-sizes.ts:304 (reachOf)
- scenario: An upper sidebar saved at 100px and a lower sidebar saved at 200px stack along a tall root's left edge. The lower sidebar has a 200px minimum, and after the host shrinks, the tall root's floor leaves only 150px for that whole column. A second flexible root to the left of the upper sidebar has a ceiling that requires the upper sidebar to grow to 180px. The shared solver caps it at 150px because the tall root's column is already 50px over budget. Growing to 180px leaves that column at 200px and satisfies the second root's ceiling without making the first root's floor violation any worse. The same overfull floor can also block a drag on the upper sidebar's left seam.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: remaining group room is subtracted from a column already wider than the growing root
- confidence: sure

## Dragging another sidebar can save a root whose own resize seams are frozen
- where: src/workspace.ts:611 (sharedSiblings)
- scenario: In a 400px top row, left and right sidebars are saved at 200px each and the middle root has a 100px floor, so both sidebars draw at 150px. The right sidebar also extends down beside a second flexible root with lock.resize, freezing the seams that size the right sidebar. Drag the left sidebar 10px narrower. This writes 150px over the right sidebar's saved 200px even though a direct drag that writes the same width field is blocked. When the window grows again the right sidebar has lost its saved width.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: sibling persistence checks the resized root's own lock but skips the shared-dimension seam lock check
- confidence: sure

## Files read

src/view.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 3 -->
