## The pixel-ratio observer accesses browser globals from a core module
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host subscribes in a browser → the core module reads window.devicePixelRatio and calls window.matchMedia directly. The core boundary requires those reads and the media-query listener to live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: DOM observer located outside the DOM adapter boundary
- confidence: sure

## Keyboard transfers can commit after their destination stops accepting them during release
- where: src/move.ts:315 (applyMove)
- scenario: Resolve a transfer from one zone to another. In a node.transitioned listener for the source entering releasing, update the destination to accepts: false, or move its anchor to another slot. applyMove checks its admission before release, but its move options do not revalidate the plan after that transition. The store still moves the source at the original numeric index.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: admission runs before the last synchronous callback boundary
- confidence: sure

## Reconfiguring an inner wrapper can discard a live track resize
- where: src/reconcile.ts:227 (reconcileOptions)
- scenario: Use pageStrategy(desktopStrategy(gridStrategy)) with declared config { inner: { resizable: true } }. Resize a grid column, which writes tracks into the desktop's current flat options. Change the declaration to { inner: { inner: { resizable: true } } }. The live tracks stay in the desktop's flat bag, but desktop now reads grid options from its own inner bag, so the column returns to its default width.
- evidence: read
- severity: medium
- size: function
- cause: scope migration only runs for the outer config bag
- confidence: sure

## Config equality drops changes to opaque custom option values
- where: src/same-config.ts:58 (sameConfig)
- scenario: A custom strategy takes a URL option for its data source, and the host updates that option from new URL('https://example.com/old') to new URL('https://example.com/new'). Store configuration accepts custom runtime values and only requires JSON safety when persisting as JSON. The two URLs have no differing enumerable string keys, so the store considers the config unchanged and the strategy keeps receiving the old URL.
- evidence: read
- severity: low
- size: function
- cause: structural record comparison ignores opaque object state
- confidence: sure

## Fractional pane depths can put a higher affordance behind its pane
- where: src/paint-rank.ts:29 (placedPaintDepths)
- scenario: A custom placed strategy draws overlapping panes at depths 0.1, 0.2, and 0.3 and a handle over the top pane at depth 0.4. In a Container without a raise mode, the pane depths become 0, 1, and 2 while the affordance still draws at its independently rounded depth. The pane covers the handle even though the strategy put the handle above it.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: panes and affordances use different depth mappings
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
src/same-config.ts
<!-- done: 5 findings, files read: 13 -->
