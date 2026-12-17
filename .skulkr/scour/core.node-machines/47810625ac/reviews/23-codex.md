## The pixel-ratio observer accesses the browser from a core module
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A browser host calls the observer to resize a canvas when moving between displays → the core module directly reads window.devicePixelRatio and installs a media-query listener. The browser-specific work belongs in a DOM adapter.
- evidence: read
- severity: low
- size: function
- cause: browser observer implemented outside the DOM adapters
- confidence: sure

## Removing a pager’s declared inner config discards live grid track sizes
- where: src/reconcile.ts:130 (configPatch)
- scenario: A page strategy wrapping a resizable grid declares `inner: { gap: 4, resizable: true }`. A gutter drag writes `inner.tracks`. The host then removes the inner declaration → reconciliation deletes the live inner bag and moves the tracks to the top level, which the pager never passes to the grid. The gap and resizable declaration may be removed, but the gesture-written track sizes should survive inside the inner bag.
- evidence: read
- severity: medium
- size: design
- cause: inner-bag removal assumes every wrapper supports flat inner options
- confidence: sure

## A strategy can require state without providing a way to initialize it
- where: src/layout-types.ts:538 (LayoutStrategy)
- scenario: A custom strategy declares `LayoutStrategy<{ offset: number }>` and reads `state.offset` inside layout. TypeScript accepts the definition with no initialState. Mount it in a new container with no persisted state → ContainerHost passes undefined and layout throws. The declared type should require a seeder or expose undefined to the implementation.
- evidence: read
- severity: medium
- size: design
- cause: optional state initializer with nonoptional state input
- confidence: sure

## Switching a desktop grid from flat to nested options resets dragged track sizes
- where: src/reconcile.ts:135 (configPatch)
- scenario: A desktop wraps a resizable grid and declares flat `cols` and `resizable`. A gutter drag writes flat `tracks`. The host moves its declaration under `inner` → reconciliation builds the new inner bag without the live tracks, and the desktop stops forwarding the flat tracks as soon as that bag exists. The grid should keep its dragged sizes when the host did not declare a replacement.
- evidence: read
- severity: medium
- size: design
- cause: flat-to-nested reconciliation omits independently written inner options
- confidence: sure

## A saved keyboard move can act on a replacement pane
- where: src/move.ts:229 (applyMove)
- scenario: A host resolves a reorder and previews it before committing. During that interval, the source pane unmounts and a new pane registers with the same ID in the same slot. The replacement is shown and the target is unchanged → applying the old plan moves the replacement because the plan checks only the ID, parent and slot. A plan for the removed pane should expire when its registration ends.
- evidence: read
- severity: low
- size: design
- cause: saved plan lacks a source registration identity
- confidence: sure

## Keyboard resolution can offer a tab the live stack has already switched away from
- where: src/move.ts:150 (resolveMove)
- scenario: In a throttled store, an adjacent stack switches tabs before its updated layout is published. The previous tab is still visible in published geometry, remains lifecycle-visible in truth and occupies the same order index. A directional move toward that tab returns a transfer plan, which applyMove immediately refuses when it checks live strategy visibility. The resolver should defer until the displayed target is still a valid live target.
- evidence: read
- severity: low
- size: function
- cause: resolution checks live membership and order but omits live strategy visibility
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
<!-- done: 6 findings, files read: 13 -->
