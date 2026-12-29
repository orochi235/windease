## A keyboard reorder plan ignores the slot produced by its controlled-order trial
- where: src/move.ts:220 (resolveMove)
- scenario: In a row [A, B, C], navigate right from A to B while the parent's `storeOrderCommit` puts A at the end using `setChildOrder`. The trial settles at 2, but resolveMove returns slot 1, so a host showing the plan advertises B's slot and applyMove commits C's. A controlled commit that leaves the order alone also produces a move plan even though A never moves.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: sibling branch uses the trial result only as a boolean
- confidence: sure

## A keyboard reparent plan reports the requested parent with the redirected parent's slot
- where: src/move.ts:239 (resolveMove)
- scenario: A keyboard move targets a pane in B, whose strategy's `land` hook moves the arrival to C, like the redirect strategy in src/dnd/DragEngine.structural-safety.test.ts. The trial returns the index in C, but the plan pairs it with B. A host previewing the move shows the wrong parent. If the hook changes to redirect to D at the same index before applyMove, the stale plan passes its slot check and commits to D.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: settledSlot drops the settled parent identity
- confidence: sure

## Keyboard move navigation ignores the explicit active drag source
- where: src/move.ts:181 (resolveMove)
- scenario: A headless binding passes rects in geometry and passes `activeDrag` separately in ResolveMoveInput. A collapse policy opens a side tray during that drag, with a visible pane as the rightward target. The truth-side move checks see the open tray, but resolveNavigation gets only the original geometry and can use the host's previous no-drag layout inputs, leaving the tray collapsed for target selection. The keyboard move misses a target it would find if the same callback were supplied directly on geometry.
- evidence: read
- severity: low
- fix: src/move.ts
- size: function
- cause: the override reaches visibility checks but not navigation
- confidence: sure

## Moving a flat declaration into an already nested live config can overwrite a live edit
- where: src/reconcile.ts:329 (scopedConfigPatch)
- scenario: With desktopStrategy(pageStrategy(gridStrategy)), declare `{ inner: { pages: 2, inner: { resizable: true } } }`, resize a grid track, then declare `{ pages: 2 }`. The live config stays nested to hold the resized track, as in src/reconcile.test.ts. An imperative update to the live pager bag changes pages to 3. The next JSX declaration moves the same pages: 2 back under inner. Reconciliation reasserts 2 even though the declared pages value is unchanged and was already applied to that live bag. The in-place edit should survive the declaration's shape change.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: value matching substitutes for option ownership when declaration and live scopes differ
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

<!-- done: 4 findings, files read: 8 -->

