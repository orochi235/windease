## The pixel-ratio observer reads browser globals from a core module
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host uses the documented observer from the core entry point. The implementation reads devicePixelRatio and installs a media-query listener from a core file, crossing the browser-adapter boundary. The standalone observer should perform those operations in a browser adapter.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts, src/pixel-ratio.test.ts
- size: function
- cause: DOM convenience implemented outside the adapter boundary
- confidence: sure

## The documented keyboard move still reorders siblings under an arrange lock
- where: src/move.ts:202 (resolveMove), src/move.ts:282 (applyMove)
- scenario: Set arrange on a strip, leave its children move-unlocked, and press Shift+Right from a pane with a right-hand sibling. Both functions allow the move, and the store's same-parent move path deliberately bypasses arrange. The README and moving guide tell keyboard and menu-command callers the key is inert and resolution returns null. The store tests explicitly assert the implemented behavior, so the keyboard documentation should describe the exception.
- evidence: read
- severity: low
- fix: README.md, src/guide/06-04-moving.stories.mdx
- size: line
- cause: keyboard documentation retained the old arrange-lock rule
- confidence: sure

## Keyboard transfers omit the destination's known headless admission strategy
- where: src/move.ts:124 (policyWorld)
- scenario: A headless host lays out a bounded grid using runStrategyForContainer, which registers the strategy for that store and container. It then calls the documented resolveMove and applyMove menu-command path without an attached ContainerHost. Moving a pane into the full grid bypasses grid canAccept unless the host separately passes a registry. The same grid is rejected when a ContainerHost is attached, although the store already knows the headless strategy.
- evidence: read
- severity: medium
- size: line
- cause: strategy lookup skips the headless registration
- confidence: sure

## Headless focus visibility is recomputed from different inputs than the layout
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: A headless host lays out a grid with includeChild hiding one otherwise visible child, or supplies a state selecting a page other than the persisted page. The visibility registration stores the strategy and viewport alone. Focus succession later runs that strategy against unfiltered children and persisted or seeded state, so it can focus a child omitted from the rendered layout.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: headless visibility registration omits layout inputs
- confidence: sure

## Fractional affordance depth is rounded over its higher neighboring pane
- where: src/paint-rank.ts:31 (placedPaint)
- scenario: A custom overlapping layout in a plain Container places two panes at depths 1 and 2 and returns a shared seam at 1.75. With all pane depths integral, placedPaint skips its depth mapping. The affordance adapter rounds 1.75 to 2 and renders the seam after the upper pane, so the seam appears and catches input above a pane that should cover it.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: integer fast path checks pane depth alone
- confidence: sure

## A rolled-back transaction can leave a new headless focus viewport installed
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: Lay out a headless grid at a wide viewport, then lay it out at a narrow viewport inside a transaction that throws. The headless registration mutates its WeakMap entry, or the entry's viewport in place, outside the store journal. After rollback the grid's focus checks still use the narrow viewport and may reject a pane the wide layout displays.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: node-associated strategy registration bypasses writeIdentity
- confidence: sure

## A turned pane can use content height in a horizontal strip
- where: src/node.ts:60 (NodeHints.sizing)
- scenario: In a horizontal strip, give a pane a 90-degree turn, preferred size 120 by 40, and sizing h set to content. If its measured height is 80, the turned footprint uses that height as its horizontal extent. The public hint documentation says the height setting is inert in a horizontal strip. The documented exception should cover axes that feed a turned footprint.
- evidence: read
- severity: low
- size: line
- cause: hint documentation describes only the unturned sizing path
- confidence: sure

## A hand-set preview accepts an explicit child order and silently discards it
- where: src/layout-types.ts:356 (LayoutPreview.insertOrder), src/run-strategy.ts:60 (runStrategyForContainer)
- scenario: A headless caller supplies insertOrder with the parent order its host would commit around a pin. The hand-preview path constructs a drop using only insertIndex, cell, or split, so it can draw a different order from the explicit order in the preview. If store-backed previews are meant to derive their order exclusively from a trial, the input type should exclude this field for those previews.
- evidence: read
- severity: low
- fix: src/dnd/hand-preview.ts, src/container-host/inputs.ts
- size: design
- cause: shared preview type advertises an order the hand-trial input ignores
- confidence: sure

## Declaring a grid child's pin can erase its existing cell
- where: src/reconcile.ts:77 (reconcilePinned)
- scenario: Drag a grid pane to an explicit cell, then change its React pinned prop to a different childOrder index without declaring a placement prop. Reconciliation calls setPinned without preserveCell, so the order change clears the cell saved by the earlier drag. The preset loader preserves that same cell when applying a declared pin. A binding changing the held order slot should preserve the independent grid location.
- evidence: read
- severity: medium
- size: line
- cause: declarative pin uses the imperative reorder's cell-clearing default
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
