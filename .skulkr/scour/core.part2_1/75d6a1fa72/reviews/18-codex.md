## A headless preview uses the parent's explicit strategy for new wrappers with the same strategy ID
- where: src/run-strategy.ts:60 (runStrategyForContainer)
- scenario: Register stripStrategy under "strip" for split wrappers. Draw an existing container with strategyId "strip" through runStrategyForContainer, passing gridStrategy as the explicit rendering strategy. Preview a cross-axis split that wraps a child. The helper replaces the "strip" entry across the entire preview, so the newly created strip is also laid out as a grid. The explicit strategy belongs to the existing parent and the created wrapper should use the registered stripStrategy.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts, src/dnd/hand-preview.ts
- size: design
- cause: container-specific strategy override stored in a strategy-ID registry
- confidence: likely

## Headless layout runs the strategy of a flow container
- where: src/run-strategy.ts:102 (runStrategyForContainer)
- scenario: Switch an existing grid container with visible panes to hints.render = 'flow', then call runStrategyForContainer with the grid strategy as before. The helper still produces grid placements and can produce grid handles. The flow contract in README.md under “Letting CSS do the layout” says the hint takes precedence over a registered strategy, and NodeHints specifies no placements or affordances in that mode.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: function
- cause: headless layout ignores the render mode
- confidence: sure

## Reconciliation discards class-backed inner options
- where: src/reconcile.ts:321 (scopedConfigPatch)
- scenario: Declare desktopStrategy(columnStrategy) with inner set to a ColumnOptions instance like the one in src/layout/config-check.test.ts, with cols supplied by a prototype getter. Reconcile a new instance after changing the desired column count. readScope accepts the instance, then scopedConfigPatch enumerates and spreads the inner bag into a plain object. The layout no longer reads cols from its getter and falls back to automatic columns. The new class-backed option should reach the wrapped strategy.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: structural merge flattens an opaque class instance
- confidence: sure

## Files read

src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts
src/response-limit.ts
src/run-strategy.ts
src/same-config.ts

<!-- done: 3 findings, files read: 10 -->
