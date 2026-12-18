## Pixel ratio observation reads browser state from a core module
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host calls the public observer to size its backing stores → the implementation outside the adapter boundary reads window.devicePixelRatio and subscribes through window.matchMedia. Those browser reads and subscriptions belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: DOM convenience lives in a core module
- confidence: sure

## A headless keyboard move can overfill a grid
- where: src/move.ts:116 (policyWorld)
- scenario: A headless host renders a one-cell grid containing a focusable pane and uses resolveMove with published geometry. An arrow from an adjacent container into that pane yields and commits a transfer even though gridStrategy.canAccept rejects the second child. The optional strategy map is absent, and policyWorld only checks for a mounted host, overlooking the strategy already known to headless layout and navigation.
- evidence: read
- severity: medium
- size: function
- cause: acceptance omits headless strategy lookup
- confidence: sure

## Headless focus visibility drops the inputs that produced the drawn layout
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: A headless renderer uses runStrategyForContainer with includeChild to omit a pane from a grid. Its strategy is recorded for focus lookup with only the viewport. Subsequent focus visibility recomputes without the filter, so it can admit a pane that the renderer omitted. The same discrepancy applies to explicit state in a stateful custom strategy, measured natural sizes and pointer-driven layouts.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: incomplete headless layout registration
- confidence: sure

## Config equality suppresses updates to objects whose values live outside enumerable keys
- where: src/same-config.ts:85 (sameConfig)
- scenario: A custom strategy takes an Intl.Collator config option to sort Swedish or German labels. A host replaces new Intl.Collator('sv') with new Intl.Collator('de'). Both instances reach the ordinary record branch and have zero enumerable keys, so reconciliation and direct config updates treat the replacement as unchanged. The strategy keeps the old sort order.
- evidence: read
- severity: medium
- size: function
- cause: unrecognized instances are compared as plain records
- confidence: sure

## A fractional affordance can paint above an integer-depth pane it should sit below
- where: src/paint-rank.ts:29 (placedPaint)
- scenario: A custom strategy rendered by a non-raising Container places overlapping panes at z=1 and z=2 and emits a shared seam at z=1.75. Since all child depths are integers, placedPaint returns no mapping. The affordance adapter rounds the seam to 2 and mounts it after the panes, allowing it to paint and take clicks over the upper pane. It should sit between the panes.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: normalization only considers pane depths
- confidence: sure

## A rolled-back transaction can change headless focus eligibility
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: Render a headless strip with overflowMode set to 'unplaced' at a viewport that fits both panes, then call the helper with a trial viewport that fits one inside store.transact and throw. The registration updates its cached viewport directly. Rollback leaves the original store and layout in place, but focus visibility still uses the narrower trial viewport and can omit a pane. The headless focus registration should retain the committed viewport.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/write.ts
- size: function
- cause: headless focus inputs are updated outside transaction bookkeeping
- confidence: sure

## Files read
src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/run-strategy.ts
src/same-config.ts

<!-- done: 6 findings, files read: 14 -->
