## The core pixel ratio entry point reads browser state and installs media query listeners
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A browser canvas host uses the README's `observePixelRatio` call → the core export reads `window.devicePixelRatio` and installs a `MediaQueryList` listener from a core file. These operations belong in a DOM adapter under the repository boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser observer implemented in a core module
- confidence: sure

## A batch reorder splits selected panes around a pin even when they can land together
- where: src/pinning.ts:74 (placeRunRespectingPins)
- scenario: In `[u, v, a, p, b]`, pin `p` at index 3 and call `store.moveNodes([a, b], parent, 5)` to send the selection to the end. After removing the selection, the desired index is 3 and the free slots are 0, 1, 2, and 4. The fallback chooses 2 and 4, leaving `[u, v, a, p, b]`. Slots 1 and 2 can hold both selected panes together while preserving the pin and the selection's source order.
- evidence: read
- severity: medium
- size: function
- cause: fallback counts free slots without checking adjacency before the requested index
- confidence: sure

## Config comparison suppresses updates to dates in custom strategy options
- where: src/same-config.ts:11 (sameConfig)
- scenario: A custom timeline strategy uses a `Date` option for its visible start. Changing a Zone's `config.start` from a Monday to the following Monday compares two objects with zero enumerable own keys, so reconciliation skips the write and the strategy keeps the old week. The same comparison suppresses the change through `store.updateContainerConfig`.
- evidence: read
- severity: medium
- size: function
- cause: enumerable-key comparison treats value objects as ordinary records
- confidence: sure

## The public layout node projection hides sizing hints that it returns
- where: src/layout-types.ts:135 (LayoutNode)
- scenario: A headless consumer calls `getLayoutNodes` to inspect panes in a container and wants to read `item.hints.aspect` or `item.hints.maxSize`. The adapter copies those normal `NodeHints` keys into every result when present, but the public type rejects both reads. The caller should be able to use the advertised node projection without casting its hints.
- evidence: read
- severity: low
- size: line
- cause: duplicated projection type lists only a subset of the copied hints
- confidence: sure

## Directional moves can follow a pane into a parent that its visible position never pointed to
- where: src/move.ts:51 (resolveMove)
- scenario: With `new Store({ throttle: { notifyMs: 1000 } })`, display siblings `a` and `b` with `b` to the right of `a`. Move `b` imperatively to a different container below the row. Before the next publish, press Shift+Right on `a`. Navigation chooses the still-displayed rectangle for `b` in the row, but the plan uses `b`'s new truth parent and reparents `a` into the container below. The gesture should defer while the destination's displayed parent and live parent disagree.
- evidence: read
- severity: medium
- size: function
- cause: published navigation target combined with its unpublished membership
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 5 findings, files read: 12 -->
