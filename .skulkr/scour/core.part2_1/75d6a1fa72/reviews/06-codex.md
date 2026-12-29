## A failed headless layout becomes the layout used by focus and drop admission
- where: src/run-strategy.ts:61 (runStrategyForContainer)
- scenario: A headless host successfully draws a container, then tries a different strategy implementation under the same registered ID. Its layout throws and the host catches the error, keeping the old frame. The helper has already replaced the strategy and inputs consulted by focus and drop admission, so those paths use the failed render's strategy even though the host never drew it.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: function
- cause: publishes layout inputs before layout succeeds
- confidence: sure

## Removing nested options discards a replacement scalar inner option
- where: src/reconcile.ts:343 (scopedConfigPatch)
- scenario: A custom strategy uses `inner` as an option that supports an inline object or a named preset string. Reconcile from `{ inner: { density: 'compact' } }` to `{ inner: 'compact' }` through the exported reconciler. The patch computes the string and then overwrites it with `undefined`. Subsequent renders remember the string as the declaration and never apply it.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: treats every non-record inner value as removal
- confidence: sure

## Flattening grid options discards the declared tracks that become active
- where: src/reconcile.ts:331 (scopedConfigPatch)
- scenario: A desktop wrapping a grid declares `tracks: { rows: [60, 60] }` alongside `inner: { resizable: true }`. While nested, resize columns so the live inner bag holds `tracks: { cols: [130, 70] }`. Remove the inner prop and keep the same outer tracks declaration. The lifted columns replace the entire outer tracks record, and the declaration diff skips the unchanged rows. The grid should receive the newly active row sizes along with the retained column sizes.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: shallow scope migration overrides fields the declaration diff skips
- confidence: sure

## A keyboard move plan can advertise a different slot from its admitted trial
- where: src/move.ts:235 (resolveMove)
- scenario: Attach a custom layout whose documented `land` hook puts arrivals at the end by calling `store.setChildOrder`. Move a pane by keyboard toward the first pane in that container. The move trial runs the hook and checks admission with the pane last, but `resolveMove` publishes slot zero from its pre-trial calculation, and `applyMove` commits the pane last. A host previewing the plan displays the wrong slot.
- evidence: read
- severity: medium
- fix: src/move.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: discards the admitted trial's settled order
- confidence: sure

## Keyboard moves ignore the open extent of a drag-expanded pane
- where: src/move.ts:125 (moveTargetIsShown)
- scenario: Put a focusable empty container beside a pane in a strip, with the built-in `collapse({ to: 0, dragTo: 80 })` policy. Start a drag that the empty container accepts. While it is open, the navigation query can select it as the neighbor, but Shift plus the same arrow refuses the move. The extra live visibility check discards the drag that made the neighbor enterable. The source check has the same mismatch.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: checks resting visibility after navigating the drag layout
- confidence: sure

## A fallback preview leaves headless focus using the previous frame's inputs
- where: src/run-strategy.ts:56 (runStrategyForContainer)
- scenario: Draw a headless grid, then shrink its viewport while supplying a hand-set preview whose source has already been unregistered. The trial cannot produce a preview, so the helper draws the ordinary grid at the new size. Because a preview argument was supplied, it never records the new viewport and filter. Focus and keyboard moves still consult the old grid and can treat panes withheld in the new frame as shown.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: function
- cause: skips headless registration based on the request instead of the rendered result
- confidence: sure

## A keyboard landing hook can rewrite a third parent's controlled order
- where: src/move.ts:279 (applyMove)
- scenario: A custom destination's `land` hook uses `store.setChildOrder` to synchronize the order of a third container whose host owns its child order. Move a pane to that destination by keyboard and supply the third container's registered callback through `orderControlFor`. The shared drop applier guards such writes when it receives the controlled parents, but the keyboard path supplies only a resolver for the source and destination checks. The third order changes directly without its controller seeing a proposal.
- evidence: read
- severity: medium
- fix: src/move.ts, src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: keyboard adapter omits controlled-order coverage for landing-hook writes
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

<!-- done: 7 findings, files read: 9 -->
