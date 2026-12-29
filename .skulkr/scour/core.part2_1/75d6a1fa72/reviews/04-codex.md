## Keyboard transfers report an index that has already been routed around pins
- where: src/move.ts:322 (applyMove)
- scenario: A keyboard transfer targets the first child C in a controlled destination ordered [C, D], with C pinned at 0. The settled proposal correctly orders [C, source, D], but the controller receives insertIndex 1. ChildOrderChange promises the requested index before pin routing, which is 0. A pointer insert requesting the same slot reports 0.
- evidence: read
- severity: low
- size: function
- cause: the pin-adjusted index is passed to the controlled commit as the requested index
- confidence: sure

## Shift-arrow rejects a pane that arrow navigation can enter during a drag
- where: src/move.ts:124 (moveTargetIsShown)
- scenario: A collapse policy gives a focusable empty container a thin resting strip and expands it while it can accept the active drag. FocusProvider supplies that drag through geometry.activeDrag(), so arrow navigation can resolve the expanded container. Shift-arrow runs the same navigation and then checks the target with the resting projection, where it is collapsed, returning no move even when the destination policies accept it. The source visibility gate has the same discrepancy.
- evidence: read
- severity: medium
- size: function
- cause: live visibility revalidation omits the navigation drag context
- confidence: sure

## Flattening a desktop around a pager drops the pager's live grid options
- where: src/reconcile.ts:243 (liftedOptions)
- scenario: Use desktopStrategy(pageStrategy(gridStrategy)) with config { inner: { pages: 2, inner: { resizable: true } } }. Resize a grid track so the pager's inner bag contains live tracks.cols, then redeclare the desktop options flat as { pages: 2 }. The desktop passes flat options to the pager, but the pager still needs its own nested grid bag. The flattening path drops that bag, including the live track widths, because forwardedOptions excludes inner and the returned patch deletes the desktop's inner. Removing resizable from the declaration should retain the independently written track widths.
- evidence: read
- severity: medium
- size: function
- cause: flattening discards a nested-only option scope beneath a flat-capable wrapper
- confidence: sure

## Headless fallback layouts leave navigation using stale layout inputs
- where: src/run-strategy.ts:56 (runStrategyForContainer)
- scenario: Lay out a headless container, then call runStrategyForContainer with a preview that cannot run, such as a hand preview of a newly locked source, and narrower viewport or updated includeChild. The function returns a normal layout at the new inputs, but skips the headless registration. Navigation and keyboard acceptance keep using the previous viewport, filter or measurements until the caller draws without passing a preview.
- evidence: read
- severity: medium
- size: function
- cause: layout registration tests for a preview request rather than a successful preview
- confidence: sure

## Keyboard transfer can leave focus on a pane its destination stack never shows
- where: src/move.ts:285 (applyMove)
- scenario: Put the focused pane A in a strip next to a stack whose activeId is B and whose show option is unset. Shift-arrow toward B resolves and commits an insert of A before B. The plain move leaves activeId at B, so the destination draws B and omits A while the store still reports A as focused. The focus adapter has no visible wrapper to present even though the keyboard guide says focus follows the move.
- evidence: read
- severity: medium
- size: function
- cause: the keyboard commit checks the old target's visibility but never ensures the focused arrival is shown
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
