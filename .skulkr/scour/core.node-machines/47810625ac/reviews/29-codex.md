## Pixel ratio observation reads browser globals from a core module
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host uses the exported observer to follow display density → the implementation reads window.devicePixelRatio, queries window.matchMedia and attaches DOM listeners from a module outside the DOM adapter boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts
- size: design
- cause: DOM adapter lives at a core path
- confidence: sure

## Fractional affordance depth can put a seam above the pane that should cover it
- where: src/paint-rank.ts:31 (placedPaint)
- scenario: A custom strategy gives two overlapping panes depths 1 and 2 and emits a seam at depth 1.75 between them. A standalone Container returns no paint mapping because both panes have integer depths. The affordance renderer rounds the seam to 2 and draws it after the panes, so it appears above the pane at depth 2 and can intercept its pointer input.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: fractional-depth detection only considers panes
- confidence: sure

## Headless layout and focus project different visible children
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: A canvas host lays out a pager with an explicit page-2 state, keeping that state outside the store as the helper permits. The draw shows page 2. When the focused pane is removed, the remembered strategy is run for succession with persisted or initial state, so it can pick a pane on page 1. The same mismatch occurs if the canvas hides a pane via includeChild and the focus projection has no copy of the filter.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: headless visibility remembers the strategy and viewport but loses other layout inputs
- confidence: sure

## A rolled-back headless layout can change future focus succession
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: A canvas draws a bounded grid at 300px, then computes a provisional 100px layout inside a store transaction that throws. The installed strategy survives the rollback. Its remembered viewport remains 100px because noteHeadlessStrategy updates its cache outside the write journal. Focus succession can skip panes that still fit in the displayed 300px layout.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: headless viewport publication bypasses the transaction journal
- confidence: sure

## Keyboard moves ignore admission rules of a known headless strategy
- where: src/move.ts:123 (policyWorld)
- scenario: A canvas host lays out a destination with runStrategyForContainer and a capacity-limited grid or custom strategy, then uses the README's resolveMove and applyMove example without supplying a registry. Navigation knows the headless strategy, but the acceptance lookup only checks an explicit map or an attached ContainerHost. A move into a full destination can commit even though the strategy would reject it.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: focus and keyboard admission resolve strategies from different sources
- confidence: sure

## Saved move plans can move a replacement pane under a recycled ID
- where: src/move.ts:257 (applyMove)
- scenario: A host resolves a move to preview or confirm it, then reloads the workspace with new registrations for the same persistent pane IDs and the same sibling slots. Applying the saved plan moves the newly registered pane because the membership, visibility and slot checks all pass. The plan should expire when the source or destination occupant registration is replaced.
- evidence: read
- severity: low
- size: design
- cause: delayed plan identifies nodes only by ID and slot
- confidence: sure

## Entering nested options can revive an ignored flat track
- where: src/reconcile.ts:218 (scopedConfigPatch)
- scenario: A desktop grid was declared with flat options and the store now has live nested options, for example after the host updated its config. Its actual inner config has tracks.cols, and the outer config still has tracks.rows, which the grid currently ignores. When the binding starts declaring inner, reconciliation treats this as a move from flat options and merges the dormant tracks.rows into the live inner tracks. Row sizes change even though the binding did not declare any rows.
- evidence: read
- severity: low
- size: function
- cause: option migration uses the prior declaration to decide which live scope is active
- confidence: sure

## Nested config patches lose an explicitly supplied own __proto__ key
- where: src/reconcile.ts:292 (configPatch)
- scenario: A custom strategy uses an inner config bag built from JSON, and a rerender adds an own __proto__ key to the existing bag, as the repository's equality tests allow for config keys. The nested merge assigns to the ordinary object's prototype setter instead of creating an own property. The strategy loses the supplied option and the assigned object can introduce inherited settings.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: line
- cause: nested merge assigns through Object.prototype
- confidence: sure

## Config equality drops changes to opaque strategy option objects
- where: src/same-config.ts:85 (sameConfig)
- scenario: A non-persisted custom strategy config carries an application settings instance with private fields and public readers. The host supplies a new instance with different settings through updateContainerConfig. Both instances have no enumerable own keys, so equality suppresses the update and layout keeps reading the old settings.
- evidence: read
- severity: low
- size: function
- cause: structural comparison treats opaque instances as plain records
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
<!-- done: 9 findings, files read: 14 -->
