## Pixel-ratio observation reads browser globals from a core module

- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host subscribes after importing the public helper. The core module reads window.devicePixelRatio and installs a MediaQueryList listener, so the browser observation sits outside the designated DOM adapters. The exported helper should resolve to a DOM adapter.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser adapter lives in core
- confidence: sure

## A typed stateful strategy can receive undefined state on its first layout

- where: src/layout-types.ts:537 (LayoutStrategy)
- scenario: Register a custom LayoutStrategy<{ count: number }> whose layout reads state.count and whose configuration and container have no persisted state. The declaration typechecks without initialState. ContainerHost.compute supplies undefined on the first frame and the strategy throws. The typed strategy contract should require a seed for a state type that excludes undefined, or require the strategy to handle the uninitialized state.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: design
- cause: optional initialization with a required state type
- confidence: sure

## A top-level Date configuration is silently discarded on update

- where: src/same-config.ts:5 (isRecord)
- scenario: A host uses the supported Date config value shape at the root, calling updateContainerConfig with a new Date after initializing config to another Date. The predicate sends both Dates to the record merge, which spreads their empty enumerable key sets and stores {} instead of the new Date. The predicate should leave Date values on the replacement path, consistently with the special handling in sameConfig.
- evidence: read
- severity: low
- fix: src/store/container.ts, src/reconcile.ts
- size: line
- cause: record guard classifies Date as a mergeable bag
- confidence: sure

## Repeated keyboard moves can undo each other while publication is throttled

- where: src/move.ts:73 (resolveMove)
- scenario: A throttled horizontal strip publishes [a, b, c]. Moving a right commits [b, a, c] in truth. Before the next publication, a second right key uses the old geometry and still picks b. Both nodes have the same parent as before, so the guard passes, b's truth index is now 0, and the right key moves a left again. Resolution should wait for the published order to catch up or use geometry matching the order it uses to calculate the move.
- evidence: read
- severity: medium
- size: function
- cause: published navigation reconciled against an unchecked truth order
- confidence: sure

## Adding the first declaration after a grid resize discards the resized axis

- where: src/reconcile.ts:117 (configPatch)
- scenario: A binding has no prior config declaration and passes undefined as prev to the exported reconciler. The live grid has tracks.cols set by a gutter resize. The binding adds { tracks: { rows: [90] } }. The early return hands the whole tracks bag to the shallow store merge, replacing the live cols and undoing the resize. First declarations should preserve sibling fields in tracks just like later declarations do.
- evidence: read
- severity: medium
- size: line
- cause: absent previous declaration bypasses nested merge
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
