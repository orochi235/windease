## Pixel ratio observation reads browser globals from the core
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host calls the exported observer in a browser → the core reads window.devicePixelRatio and registers a media-query listener directly. These browser operations belong in a DOM adapter under the core boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser adapter implemented in a core module
- confidence: sure

## A keyboard transfer can commit after its destination fills during release
- where: src/move.ts:315 (applyMove)
- scenario: Shift+Arrow targets a container with one visible child and `accepts: { max: 2 }`. A synchronous `node.transitioned` listener for the source entering `releasing` registers and shows another child in that destination → the keyboard move still lands a third child. If the listener removes the destination instead, the move can throw. The plan should be refused when its destination changes during release.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: keyboard admission runs before synchronous release listeners only
- confidence: sure

## Switching a grid declaration between flat and nested config resets resized tracks
- where: src/reconcile.ts:215 (reconcileOptions)
- scenario: A desktop wrapping a grid declares flat `tracks: { cols: [100, 100] }`. A gutter drag writes live widths `[120, 80]`, then the binding changes its declaration to `inner: { tracks: { cols: [100, 100] } }` → the grid returns to `[100, 100]` even though the declared widths stayed the same. The reverse switch also reasserts the declared widths.
- evidence: read
- severity: medium
- size: function
- cause: declaration diffs compare physical bag paths across option-scope changes
- confidence: sure

## Wrapping a custom strategy without a config spec drops live inner options during a scope change
- where: src/reconcile.ts:195 (reconcileOptions)
- scenario: A desktop wraps a custom icon strategy with no optional `configSpec`. The icon strategy reads a flat `iconGap` option that the host updates through `updateContainerConfig`. The binding then declares `inner: { density: 'compact' }` → the strategy stops seeing the live gap, because its forwarded key set is empty and the desktop now reads only the nested bag.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: an absent config spec is treated as an exhaustive list containing no forwarded options
- confidence: sure

## Distinct URL options compare equal and leave the old config in the store
- where: src/same-config.ts:58 (sameConfig)
- scenario: A custom strategy uses an in-memory `baseUrl` option and reads its `href` for a named endpoint. A binding replaces `new URL('https://example.com/inbox')` with `new URL('https://example.com/archive')` → the comparator sees two objects with no enumerable string keys and reconciliation keeps the inbox URL.
- evidence: read
- severity: low
- size: function
- cause: opaque objects fall through to enumerable-key comparison
- confidence: sure

## A strategy can require state while omitting the only way to initialize it
- where: src/layout-types.ts:556 (LayoutStrategy.initialState)
- scenario: A custom strategy is declared as `LayoutStrategy<{ active: number }>` and its layout reads `state.active`. The interface accepts it without an initializer. Registering it with a newly created container and laying it out sends `undefined` to the callback and throws on the first layout. The type should require a seed or expose the possibility of uninitialized state to the callback.
- evidence: read
- severity: low
- size: design
- cause: the seed is optional independently of the state type
- confidence: sure

## Fractional pane depth normalization can put a handle underneath its panes
- where: src/paint-rank.ts:33 (placedPaintDepths)
- scenario: A strategy paints three overlapping panes at depths 0.1, 0.2 and 0.3 and puts a resize handle above them at depth 1. In a plain `<Container>`, pane depths become 0, 1 and 2 while the handle keeps depth 1 → the top pane paints over the handle and intercepts its pointer input. This also affects grid seams under Warp's tilt pass when projected pane depths occupy enough distinct levels.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: normalization assigns integer layers to placements without accounting for affordance layers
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

<!-- done: 7 findings, files read: 13 -->
