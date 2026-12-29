## An undragged fixed-width root can disappear from the shared width budget
- where: src/workspace-sizes.ts:69 (unsavedExtent)
- scenario: Stack two fixed-width 200px sidebars on the same side of a 200px-wide center with a 200px minimum, as in the documented CSS-sized workspace setup. Only the upper sidebar has a saved size, and after the workspace shrinks the measured center is 150px. The solver treats the lower sidebar's equal measured width as proof it will shrink with the upper one. It budgets the column at 150px and returns no width for the lower sidebar, whose CSS still holds it at 200px. The center still has only 150px beside the lower sidebar. The unsaved fixed width should keep counting unless the host has established that it follows the sized sidebar.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.ts, src/workspace.ts
- size: design
- cause: inferred CSS sizing from equal measurements
- confidence: sure

## An already constrained row blocks widening that would leave its width unchanged
- where: src/workspace-sizes.ts:305 (reachOf)
- scenario: A saved 100px sidebar borders two flexible roots. The upper row has 400px total and its flexible root has a 220px ceiling, so it needs the sidebar at 180px. In the lower row the same sidebar shares a column with a stacked 200px sidebar whose minimum is 200px. The lower row also has 400px total, but its flexible root has a 250px floor, leaving an unattainable column budget of 150px. reachOf caps the shared sidebar at 150px, so the upper flexible root stays at 250px and exceeds its ceiling. The shared sidebar could reach 180px without adding even one pixel to the lower row's existing 200px column or worsening its floor shortfall.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.ts
- size: line
- cause: existing shortfall subtracted from occupied column width
- confidence: sure

## A seam can remain active after one endpoint scrolls entirely out of its clip
- where: src/workspace.ts:493 (workspaceAffordanceClip)
- scenario: An x seam connects a root ending at x=100 and another beginning at x=140. The first root has scrolled entirely to the left of its clipping frame, which starts at x=105. The second root's clip starts at x=110. Both clips extend through x=140 and share the seam's vertical span. The hidden-facing-edge check returns the intersection of the two frames, which still covers the seam at x=120. The handle remains visible and liveResizeSeam will accept a drag even though the first root exposes no edge.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: failed edge visibility falls back to overlapping frame clips
- confidence: sure

## A seam for the narrower far-side root reports the wrong current position
- where: src/workspace.ts:375 (workspaceSizing)
- scenario: A 300px flexible root borders two stacked right-side roots, one 100px wide and one 200px wide, both starting at x=300. Both seams use sizes: 'after' and neither root has a saved size. The 100px root's separator is drawn at the measured edge at x=300 but reports valueNow=400, since projection subtracts its 100px measured width from the 500px budget that includes the wider root. The 200px root's separator reports 300 for the same edge. Both separators should report the measured extent of the before root.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: function
- cause: column width used as the narrower seam's pair width
- confidence: sure

## Files read

src/view.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 4 findings, files read: 3 -->
