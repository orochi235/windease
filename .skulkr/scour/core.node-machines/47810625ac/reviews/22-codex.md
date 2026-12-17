## The core pixel-ratio observer reads browser globals directly
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host calls the public observer in a browser and the core module reads window.devicePixelRatio and subscribes through window.matchMedia. These browser reads and subscriptions belong in a DOM adapter under the repository's boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: design
- cause: DOM adapter implementation lives in a core module
- confidence: sure

## Keyboard reordering stops under an arrange lock that permits pointer reordering
- where: src/move.ts:161 (resolveMove)
- scenario: Leave move unlocked on the children and set only arrange on their parent. A pointer drag can reorder through moveNode's force-enabled same-parent branch, but the equivalent directional keyboard move resolves to null and applyMove also refuses it. The documented arrange contract leaves drag reordering available.
- evidence: read
- severity: medium
- size: function
- cause: keyboard reorder uses the arrangement setter's permission
- confidence: sure

## Keyboard transfers can commit after a transaction listener invalidates the plan
- where: src/move.ts:291 (applyMove)
- scenario: A Shift+Arrow plan targets the slot before the first pane in another container. A synchronous transaction.begin listener changes that container's order or switches accepts to false. The keyboard path already validated the old anchor and policy and passes the old index to moveNode, which commits into the changed layout. The pointer commit passes an admission guard evaluated after transaction.begin.
- evidence: read
- severity: medium
- size: function
- cause: validation happens before the last synchronous mutation boundary
- confidence: sure

## Switching a wrapper from flat to nested options drops live track widths
- where: src/reconcile.ts:129 (configPatch)
- scenario: Use desktopStrategy(gridStrategy) with flat grid options, then resize a column so the grid writes flat tracks.cols. Change the declaration to nested inner options such as { inner: { cols: 2, gap: 8 } }. Reconciliation leaves the live tracks at the outer level while desktop now gives the grid only inner. The widths disappear from layout despite the new declaration leaving tracks unspecified.
- evidence: read
- severity: medium
- size: function
- cause: live options are carried across only when leaving nested form
- confidence: sure

## A non-undefined layout state type can omit the hook that supplies it
- where: src/layout-types.ts:538 (LayoutStrategy.initialState)
- scenario: Register a custom LayoutStrategy<{ columns: number }> whose layout reads state.columns and omit initialState. The strategy and its registration typecheck, but on its first layout the host supplies undefined and the read throws. The declaration should require a seed when state excludes undefined or make the callback handle unseeded state.
- evidence: read
- severity: medium
- size: design
- cause: state generic and optional seeding hook are independent
- confidence: sure

## Directional moves bypass an attached destination strategy's capacity without a duplicate registry
- where: src/move.ts:185 (resolveMove)
- scenario: Attach ContainerHosts for two strips and give the destination strip maxItems: 1 with one pane already inside. Call resolveMove and applyMove with the store and geometry, omitting the optional strategies argument. Navigation can already look up strategies from attached hosts, but both move phases pass an undefined strategy resolver to the acceptance check. The move lands and overfills the strip even though its canAccept would refuse.
- evidence: read
- severity: medium
- size: function
- cause: move acceptance omits the host registry fallback
- confidence: sure

## Switching to flat options drops a live track axis when the other axis is declared
- where: src/reconcile.ts:157 (configPatch)
- scenario: A floating grid previously declares { inner: { cols: 2 } } and a column resize writes inner.tracks.cols. The next declaration uses flat options { cols: 2, tracks: { rows: [90] } }. The inner removal sees that tracks is declared at the top level and discards the entire live tracks object. Only the row sizes reach the grid, even though ordinary tracks reconciliation preserves the other axis.
- evidence: read
- severity: medium
- size: function
- cause: flat migration tests ownership at bag level instead of per track axis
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
