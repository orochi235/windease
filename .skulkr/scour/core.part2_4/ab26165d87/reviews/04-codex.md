## A fixed-width CSS sidebar disappears from the size budget when a stacked sidebar measures as wide
- where: src/workspace-sizes.ts:69 (unsavedExtent)
- scenario: Stack two 100px sidebars in a CSS column sized by its widest child. The top sidebar has a saved width of 100 and the bottom one still uses its opening CSS width of 100. Beside them are a 300px flexible main pane with a 300px floor and a saved 100px right sidebar. Drag the top sidebar down to 50 while the right sidebar stays at 100. With the old measurements, the solver discounts the lower sidebar because it measured as wide as the saved one, so a subsequent right-seam drag can grow the right sidebar to 150. The lower sidebar still takes 100px in CSS, so the main pane loses 50px below its floor until measurement catches up. The budget should keep counting the lower sidebar's fixed CSS width throughout.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: Equal measured widths are treated as evidence of CSS stretching.
- confidence: sure

## Greedy ceiling fitting can leave a pane over its maximum even when all limits fit
- where: src/workspace-sizes.ts:115 (settle)
- scenario: Lay out three 500px rows, with a left sidebar S spanning the top and middle rows and a right sidebar E spanning the middle and bottom rows. The top has its own right sidebar D and the bottom its own left sidebar F. Save all four at 100px. Give the top and bottom flexible panes a 200px maximum, the middle a 250px floor, D a 200px cap and F a 150px cap. With the top flexible root's ID sorting before the bottom's, both initial ceiling attempts reach a strain of 1.5 and top wins the tie. It raises S and D to 150px, using all the room the middle floor permits. The bottom can now only raise F to 150px, leaving its flexible pane at 250px. S=100, D=200, E=150, F=150 satisfies all three center limits and both sidebar caps.
- evidence: read
- severity: medium
- size: design
- cause: Each ceiling fit commits its allocation without revisiting it when a later fit needs the same room.
- confidence: sure

## Files read

src/view.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 2 findings, files read: 3 -->
