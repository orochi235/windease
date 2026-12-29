## An unrelated ceiling can remove the proportional split from a row
- where: src/workspace-sizes.ts:103 (solveSizes)
- scenario: One row has two unlocked sidebars saved at 100 px, with room to grow and a center ceiling that leaves 300 px for them. Another independent row needs its only sidebar, saved at zero, to take 50 px. On its own the first row gets 150/150. With the second row present, the fast path skips its zero-saved sidebar and discards the first row’s 150/150 proposal. The fallback concentrates the 100 px of growth on one sidebar in the first row because every split with the same total growth has the same distance cost. Independent rows should keep the same proportional split.
- evidence: read
- severity: medium
- fix: src/workspace-ceilings.ts
- size: function
- cause: global fallback replaces already settled independent groups
- confidence: sure

## A ceiling that loses to another row’s floor still removes every seam on their shared sidebar
- where: src/workspace.ts:566 (constrainSeam)
- scenario: A 100 px sidebar borders two flexible centers stacked in a 500 px wide workspace. The upper center has a 400 px minimum and the lower center has a 300 px maximum. Drawing honors the upper floor and leaves the sidebar at 100 px. The lower center’s unmet ceiling then imposes a sidebar minimum of 200 px while the upper floor imposes a maximum of 100 px. Both handles disappear and both dispatches are refused, even though shrinking the sidebar is safe under the documented floor-first rule.
- evidence: read
- severity: medium
- size: function
- cause: projected drag bounds reimpose a discarded ceiling
- confidence: sure

## A resize lock on a held sidebar prevents canceling the drag on the opposite sidebar
- where: src/workspace.ts:940 (dispatchWorkspaceSeam)
- scenario: Two sidebars saved at 200 px each draw at 150 px to leave the center its 200 px minimum in a 500 px row. Drag the left sidebar 20 px narrower. Dispatch saves 130 px on the left and pins the right at its already drawn 150 px. Lock the right sidebar during the gesture, then press Escape. The left seam still permits resizing, but undo refuses the entire drag because the right sidebar’s log marks its hold as a resize. The drag should restore the left size and release the temporary size hold on the right.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: companion width holds are logged as resizes
- confidence: sure

## Files read

src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 2 -->
