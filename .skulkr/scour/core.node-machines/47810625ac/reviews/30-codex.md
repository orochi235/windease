## The core pixel-ratio module reads and subscribes to the DOM
- where: src/pixel-ratio.ts:21 (observePixelRatio)
- scenario: A browser canvas host calls the public observer → a core module reads window.devicePixelRatio and installs a MediaQueryList listener. The observer belongs in a DOM adapter under the core boundary, including when it safely returns on a headless host.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: design
- cause: browser observer lives in a core module
- confidence: sure

## Headless keyboard moves bypass the destination's known strategy
- where: src/move.ts:123 (policyWorld)
- scenario: Lay out two roots headlessly with runStrategyForContainer, with one visible pane in a destination grid configured with maxItems: 1. Use the returned rectangles to resolve and apply a keyboard move into that grid, as in the README's resolveMove example without a strategy map → policyWorld never consults the strategy recorded by the headless layout, so both checks skip grid.canAccept and admit a second pane. Passing a registry or mounting a host for the same destination refuses it.
- evidence: read
- severity: medium
- size: function
- cause: destination strategy lookup ignores headless registrations
- confidence: sure

## Headless focus projection omits the inputs used to draw the children
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: Lay out a grid capped at one item with children A then B and pass includeChild that excludes A → the returned layout draws B, but focus projection knows only the strategy and viewport and runs the grid on both children. It sees A in the only slot and refuses B as a keyboard move target even when the host supplies B's visible rectangle. The projection also loses the caller's natural sizes, pointer, drag, and explicit strategy state.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: headless registration stores only strategy and viewport
- confidence: sure

## Flattening two wrappers drops live grid track sizes
- where: src/reconcile.ts:238 (scopedConfigPatch)
- scenario: Use desktopStrategy(floatingStrategy(gridStrategy)) and declare { inner: { inner: { resizable: true } } }. Resize an icon grid track so tracks is written alongside that inner resizable option, then switch the equivalent declaration to flat { resizable: true } → the outer flatten drops currentInner.inner entirely, so the resized track reverts to its default. A one-wrapper flatten carries the same edit across.
- evidence: read
- severity: medium
- size: function
- cause: flattening filters out inner before recursing into its live options
- confidence: sure

## A fractional handle can paint above an integer pane it belongs behind
- where: src/paint-rank.ts:31 (placedPaint)
- scenario: A custom strategy renders overlapping panes at depths 1 and 2 and a shared resize handle at depth 1.75. In a plain placed Container, placedPaint returns no mapping because both pane depths are integers. The handle rounds to 2 and renders after the pane at 2, so it paints and receives pointer hits above that pane in their overlap. Adding a fractional pane elsewhere activates the mapping and puts the same handle below the pane at 2.
- evidence: read
- severity: low
- fix: src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: depth normalization considers only pane depths
- confidence: sure

## The documented arrange lock does not stop a keyboard reorder
- where: src/move.ts:203 (resolveMove)
- scenario: In a strip with visible siblings A and B, set only lock.arrange on the parent and invoke the README's resolveMove/applyMove example with A focused and B to its right → the example returns and applies a sibling reorder, while the README promises an inert key and a null result. The store's documented gesture rule and the saved-reorder test allow the move, so the keyboard documentation should describe that rule.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: README describes a superseded keyboard lock rule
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
