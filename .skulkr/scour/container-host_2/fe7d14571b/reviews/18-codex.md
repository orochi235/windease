## A fill proposal for an indirectly affected resize-locked pane throws
- where: src/container-host/placement.ts:175 (applyPlacements)
- scenario: A custom strip affordance proposes `{ fill: true }` for a secondary pane that has `lock.resize` and is outside the affordance's `affects` list. The host recognizes size, share and span when refusing a locked secondary pane, so this proposal falls through to `assertPlacementPatch`, which recognizes fill and throws `LockedError`. The gesture should be refused cleanly just as it is for a size proposal to the same pane. The later forced write's lock recheck also omits fill.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: inconsistent classification of resize keys
- confidence: sure

## A cell query mixes the published destination with an unpublished incoming pane
- where: src/container-host/state.ts:221 (incomingLayoutItem)
- scenario: A throttled store holds an incoming pane's lifecycle publication. Before the dwell expires, patch its grid span from one column to two, then query the destination grid with `host.cellAt(point, paneId)`. The grid's resident items and configuration come from the published tree, but the incoming span comes from truth. Its cell query can reject or displace a resident using a two-column footprint while the published pane still has a one-column footprint. The query should project both the destination and the incoming pane from one store view.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: incoming projection hardcodes truth
- confidence: sure

## Grid span drags write placement without reporting a resize to the gesture
- where: src/container-host/placement.ts:239 (applyPlacements)
- scenario: Drag a grid span handle far enough to grow a one-column pane to two columns. The span patch lands and is recorded in the drag log, but the pane is missing from the dispatch's `written` set, which only receives size and share patches. `AffordanceHandle` therefore treats a span-only pointer step as having written nothing. In particular, releasing before the grid update paints can miss the final-resize signal the React path derives from a write. Controlled span proposals have the same omission in `deliverNotices`.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: line
- cause: write tracking omits span
- confidence: sure

## Mounting a nested host can leave the outer row using pre-mount size limits
- where: src/container-host/wire.ts:38 (wire)
- scenario: Cache an outer strip's layout while its inner strip has no host and contributes a pane with a large `minSize`. Then attach the inner host with an `includeChild` filter that excludes that pane, as a mounted view can do without altering the store. Derived limits now use the new filter, but registering the host only asks the outer host to recheck collapse. With no collapse policy it does nothing, so the outer layout retains the old minimum and seam travel until an unrelated invalidation.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: nested host attachment invalidates collapse alone
- confidence: sure

## Nested strategies can read hints the outer cache never invalidates for
- where: src/container-host/wire.ts:208 (wire)
- scenario: A custom nested strategy's pure `limits` hook uses a child's `preferredSize.w` as the width floor for a displayed widget. Cache its enclosing strip's layout, then update that preferred width with `store.setHints`. The changed widget is a grandchild of the outer host, and the hints event only checks nested dependencies for render, minSize, maxSize and turn. The outer strip keeps the previous floor even though a fresh layout would use the new width.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: line
- cause: descendant hint invalidation assumes built-in limit inputs
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 5 findings, files read: 6 -->
