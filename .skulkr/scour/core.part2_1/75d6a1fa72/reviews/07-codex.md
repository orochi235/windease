## A keyboard move plan can advertise the wrong slot after a landing hook
- where: src/move.ts:235 (resolveMove)
- scenario: A destination's attached custom strategy uses its landing hook to put new panes last. Arrow toward its first pane from another container. The policy trial sees the accepted arrangement with the arrival last, but the returned plan still advertises the first slot from the pre-hook pin calculation. Applying that plan puts the pane last.
- evidence: read
- severity: medium
- fix: src/move.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: landing slot computed outside the move trial
- confidence: sure

## An existing inner bag can swallow a newly declared nested option
- where: src/reconcile.ts:297 (scopedConfigPatch)
- scenario: Declare desktop(grid) with flat `{ cols: 3 }`, then write `inner: { tracks: { cols: [120, 80, 80] } }` through the store. On the next render move the cols declaration to `{ inner: { cols: 3 } }`. The existing live inner bag prevents moving the flat value, but the diff still treats the flat declaration as prior ownership of nested cols. It deletes the flat cols and leaves inner.cols unset, so the explicit count is lost.
- evidence: read
- severity: medium
- size: function
- cause: prior declaration projected across a scope the live config already left
- confidence: sure

## Removing inner can overwrite a flat track declaration that now takes effect
- where: src/reconcile.ts:332 (scopedConfigPatch)
- scenario: Declare desktop(grid) with a flat row-track list and an `inner` bag that enables grid resizing. Resize a column so the grid writes `inner.tracks.cols`, then remove the inner bag while retaining the flat row declaration. The lifted columns replace the entire flat tracks bag and the unchanged declaration is skipped. The columns should carry over and the declared rows should still apply.
- evidence: read
- severity: medium
- size: function
- cause: lifting replaces the option group before diffing the flat declaration
- confidence: sure

## A failed headless layout replaces the strategy used by later navigation
- where: src/run-strategy.ts:61 (runStrategyForContainer)
- scenario: Draw a container headlessly, then try a replacement custom strategy for the same container id and catch its layout error. The failed strategy has already replaced the drawn-layout entry, which outranks the caller and store registries. A later visibility or navigation query can use the failed strategy instead of the last successful drawing.
- evidence: read
- severity: medium
- size: function
- cause: drawn strategy recorded before layout succeeds
- confidence: sure

## A refused headless preview leaves visibility on the previous viewport
- where: src/run-strategy.ts:56 (runStrategyForContainer)
- scenario: Draw an adaptive grid headlessly, resize it, and pass a hand-set preview whose source is now locked. The helper correctly falls back to drawing the base grid at the new size, but skips recording that draw because a preview argument was supplied. Navigation still evaluates the grid at the old viewport and can reject a pane that just became visible.
- evidence: read
- severity: low
- size: function
- cause: layout inputs recorded by preview argument presence instead of the layout returned
- confidence: sure

## Files read

src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts
src/run-strategy.ts

<!-- done: 5 findings, files read: 9 -->
