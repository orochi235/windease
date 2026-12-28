## A failed headless layout replaces the last successful layout inputs
- where: src/run-strategy.ts:61 (runStrategyForContainer)
- scenario: A headless host successfully draws a pane row, then tries a new viewport or caller-held state that its custom strategy rejects by throwing. The helper records the new inputs before layout runs. After the host catches the error and keeps the existing drawing, focus and drop queries can use the failed draw's viewport, state, and child filter instead of the successful draw's inputs.
- evidence: read
- severity: medium
- size: function
- cause: headless draw recorded before layout succeeds
- confidence: sure

## Keyboard move plans can advertise a different slot from the one their trial commits
- where: src/move.ts:101 (transferSlots)
- scenario: A destination row has children A and B. Its mounted strategy uses the supported land hook's store argument to move arrivals to the end, for example to keep new panes after existing panes. A keyboard move directed at A proposes slot 0; the acceptance trial actually sees the arrival at slot 2 and admits it. resolveMove throws the trial's resulting order away and advertises slot 0, and applyMove's slot check still passes before the hook puts the pane at slot 2.
- evidence: read
- severity: medium
- fix: src/move.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: predicted index ignores the admitted trial's order
- confidence: sure

## Changing a nested stack option can suppress selection of a dropped tab
- where: src/reconcile.ts:323 (scopedConfigPatch)
- scenario: A stack inside a pager uses show: 'dropped' and has activeId A. During a move of B into the container, its mounted landing hook uses the supplied store to reconcile a new nested headerSize. Reconciliation writes the whole merged inner bag including the unchanged activeId A. writeContainerConfig treats that as an explicit selection and invalidates the arrival's captured selection, so B stays inactive even though the declaration changed only headerSize. The equivalent headerSize edit on an unwrapped stack leaves automatic arrival selection intact.
- evidence: read
- severity: low
- fix: src/reconcile.ts, src/store/container.ts, src/focus/arrangement.ts
- size: design
- cause: full nested config replacement interpreted as a selection write
- confidence: sure

## Keyboard transfers can bypass another container's controlled order
- where: src/move.ts:279 (applyMove)
- scenario: A keyboard move goes between two uncontrolled containers. The destination's mounted land hook updates the order of a separate container whose host registered an order control, for example to keep a pane list in sync. resolveMove and applyMove accept the transfer and commit the unrelated order change directly. The pointer drop path passes the registered controls to applyDrop, which detects that rewrite and rolls back the drop. The keyboard path passes only a lookup, so the same guard never checks that container.
- evidence: read
- severity: low
- fix: src/move.ts, src/react/focus/FocusProvider.tsx, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: keyboard drop omits the registered order-control collection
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

<!-- done: 4 findings, files read: 9 -->
