## A ceiling conflict changes the sidebar proportions in a separate row
- where: src/workspace-sizes.ts:118 (solveSizes)
- scenario: Lay out a 500px top row with left A and right B saved at 100px each and a center capped at 200px. Extend A beside a second center whose floor leaves at most 100px for A. In a separate 500px row, give C and D the same 100px saved widths around another center capped at 200px. The proportional proposal in the top row makes A 150px, so the solver discards the proposal for every row. The fallback gives A/B 100/200 as required, but its objective for the independent row only minimizes total movement. Its basic solution gives C/D 200/100 or 100/200, even though 150/150 fits and is what the independent row draws on its own.
- evidence: read
- severity: medium
- size: function
- cause: global fallback discards independent proportional fits
- confidence: sure

## Separate CSS grid tracks are counted as one when their roots occupy different rows
- where: src/workspace.ts:313 (groupColumns)
- scenario: Use three adjacent grid columns of 80px, 120px, and 300px. A sits in column one on the top row, B in column two on the bottom row, and the flexible center spans both rows in column three with a 300px minimum. Declare both x seams from A and B to the center. Both roots are left of the center, but their horizontal tracks consume space independently. The cross-axis-only grouping puts A and B in one column and lets A grow from 80px to 120px against the existing 120px maximum. In the actual grid the growth consumes another 40px, leaving 260px for the center or forcing overflow.
- evidence: read
- severity: medium
- size: design
- cause: cross-axis separation is treated as proof of a shared track
- confidence: sure

## Files read
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 2 findings, files read: 2 -->
