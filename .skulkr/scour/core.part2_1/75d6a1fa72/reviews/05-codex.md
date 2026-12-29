## Keyboard move admission ignores a store-backed controlled order
- where: src/move.ts:235 (resolveMove)
- scenario: Move a pane by keyboard toward the pinned last child in another container. Pin routing proposes appending the pane, and the destination's accept policy requires the arrival to be last. A storeOrderCommit for that destination puts new arrivals first with setChildOrder after moving them into the container. resolveMove and applyMove both check the append, and the callback then commits the arrival at the front without that order passing the same policy.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: admission checks the proposed order rather than the store-backed controlled result
- confidence: sure

## Leaving a flat wrapper's nested config drops the inner pager's live grid tracks
- where: src/reconcile.ts:327 (scopedConfigPatch)
- scenario: Use desktopStrategy(pageStrategy(gridStrategy)) with a declaration such as { inner: { pages: 2, inner: { resizable: true } } }. Resize a grid column so the live grid config under inner.inner gains tracks.cols. Remove the desktop's inner declaration. liftedOptions discards the pager's inner bag before the outer inner is deleted, so the grid loses its live sizing. The pager still requires a nested bag for its grid options, so the live tracks need to stay at that scope.
- evidence: read
- severity: medium
- size: function
- cause: flattening discards a nested-only descendant's option bag
- confidence: sure

## A rejected headless preview prevents the resting layout from refreshing navigation inputs
- where: src/run-strategy.ts:56 (runStrategyForContainer)
- scenario: A headless client renders a stack, then switches its child filter and supplies a hand-set preview for a pane that has just been unregistered. The preview is refused and the helper draws the resting stack with the new filter. The navigation and focus code still sees the filter and viewport from the last call without a preview, so it can disagree about which child the stack displays.
- evidence: read
- severity: medium
- size: function
- cause: recording the resting layout is gated on preview presence instead of preview success
- confidence: sure

## Headless split previews ignore a split strategy registered on the store
- where: src/run-strategy.ts:72 (runStrategyForContainer)
- scenario: Register stripStrategy as 'strip' in StoreOptions.strategies and pass gridStrategy to lay out a grid parent. Request a split preview onto a child without passing the helper's optional registry. The trial can create the strip wrapper, but preview validation sees only the grid in the helper's registry and falls back to the resting layout. The store already has the strategy needed to lay out the new wrapper.
- evidence: read
- severity: medium
- size: function
- cause: preview builds its strategy registry solely from the helper's arguments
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
