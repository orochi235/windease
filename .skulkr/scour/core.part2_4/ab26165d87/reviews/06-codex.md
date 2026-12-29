## A conflicting flexible-pane ceiling suppresses every seam on a shared sidebar
- where: src/workspace.ts:482 (addLimits), src/workspace.ts:566 (constrainSeam)
- scenario: One left sidebar serves two stacked flexible panes in a 400px-wide grid. The sidebar has a saved width of 200px, the upper pane has a 250px maximum, and the lower pane has a 270px minimum. The size solver draws the sidebar at 130px to preserve the lower pane's floor. The upper pane contributes a 150px lower bound and the lower pane contributes a 130px upper bound to the same sidebar dimension, so both handles disappear and even shrinking the sidebar through the lower handle is impossible. The documented floor precedence should leave the sidebar draggable within the floor-safe range.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: Drag bounds intersect ceilings and floors again after the size solver has resolved their conflict.
- confidence: sure

## A stacked sidebar's CSS margin makes the shared resize range too small
- where: src/workspace.ts:472 (sharedGroups)
- scenario: In a 400px CSS grid with columns `max-content 1fr`, put two stacked sidebars in the first track and let the flexible root span both rows of the second track. The first sidebar's measured box is 100px wide with an 80px end margin, the second measures 150px with no margin, and the flexible root measures 220px and has a 200px floor. Growing the second sidebar to 200px leaves the flexible root exactly 200px. The solver instead counts the track as 150px, computes a 370px total, and clamps a drag from 150px to 170px even though the grid accommodates the full drag.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/react/workspace-measure.ts, src/react/Workspace.tsx
- size: design
- cause: The budget assumes the width of a shared track equals the widest root box and lacks data about per-root space outside those boxes.
- confidence: likely

## A positive minimum gives a sidebar saved at zero an early share of ceiling growth
- where: src/workspace.ts:413 (drawnSizes), src/workspace-sizes.ts:298 (riserOf)
- scenario: In a 500px row, save the left sidebar at 0px with a 100px minimum, save the right sidebar at 100px with a 300px maximum, and set the flexible center's maximum to 200px. Both sidebars start drawn at 100px and need to absorb 100px more. The solver grows them to 150px each because the clamped size classifies the left as positive. The documented zero-saved priority would leave it at its 100px floor and grow the right sidebar to 200px.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/workspace-sizes.ts, src/workspace-ceilings.ts
- size: design
- cause: The solver receives the clamped size without the saved value that determines growth priority.
- confidence: sure

## Files read

src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 2 -->
