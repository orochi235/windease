## The pixel-ratio observer reads browser globals from a core module
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A browser canvas host subscribes using the documented helper → the core module reads window.devicePixelRatio, calls window.matchMedia, and attaches a browser listener. Those browser operations belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts, src/pixel-ratio.test.ts
- size: function
- cause: adapter implemented in a core module
- confidence: sure

## Moving an unchanged grid track declaration into or out of inner config undoes a live resize
- where: src/reconcile.ts:180 (reconcileOptions)
- scenario: A desktop wrapping a grid declares flat tracks.cols as [100, 100]. A seam drag changes the live widths to [120, 80], then the host moves the same [100, 100] declaration under inner. unownedOptions discards the live cols because the old declaration named it, and configPatch treats the new nested cols as a fresh value. The seam snaps back even though the declared grid widths did not change. Moving the same declaration back to flat has the same problem.
- evidence: read
- severity: medium
- fix: src/reconcile.test.ts
- size: function
- cause: declaration ownership compared at physical paths across a scope change
- confidence: sure

## A retained keyboard plan can commit after a release listener invalidates its destination
- where: src/move.ts:315 (applyMove)
- scenario: Resolve a transfer into a strip, then have a node.transitioned listener set the destination's accepts to false as the source enters releasing. applyMove passes its policy only as ADMIT_MOVE, which moveOne invokes before release. The post-release validation checks capability, lifecycle, source and locks, then moves the pane anyway. A listener that reorders the destination can likewise make the stored insertion slot target a different pane.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/move.test.ts
- size: function
- cause: admission checked before a synchronous mutation boundary
- confidence: sure

## Fractional pane depths are remapped independently of their handles
- where: src/paint-rank.ts:29 (placedPaintDepths)
- scenario: A placed custom strategy returns overlapping panes at z 10.1 and 10.2 and a drag handle at z 10.1 for the lower pane. In Container without raise, the panes get CSS depths 0 and 1 from placedPaintDepths, but the handle keeps its original z and rounds to 10, so a handle on the covered pane paints and takes clicks over the front pane. A shared depth mapping must cover both outputs.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: pane-only depth normalization
- confidence: sure

## A stateful layout strategy can require state without providing a way to seed it
- where: src/layout-types.ts:556 (LayoutStrategy.initialState)
- scenario: A caller follows the custom strategy guide's shape, types it as LayoutStrategy<{ selected: string }>, and reads state.selected in layout. The object typechecks with just name and layout. Mounting a new container with no saved state makes ContainerHost pass undefined, so the first layout throws even though the declared layout input guarantees an object.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/container-host/strategy-calls.ts
- size: design
- cause: optional initializer with a required non-undefined state
- confidence: sure

## resolveMove offers a move for a tab that applyMove already considers hidden
- where: src/move.ts:154 (resolveMove)
- scenario: Under notifyMs throttling, focus a tab in one stack and change the stack's active tab in truth while the old tab is still published and has geometry. A visible pane in a neighboring root is to its right. The old tab is still lifecycle-visible and its membership and order match, so resolveMove can offer the transfer. applyMove immediately refuses it through sourceIsVisibleIn, even without another intervening change. The same live source visibility check should gate the offered plan.
- evidence: read
- severity: medium
- fix: src/move.test.ts
- size: line
- cause: live shownness checked for the target only during resolution
- confidence: sure

## Equal-looking config objects can hide an update to an opaque value
- where: src/same-config.ts:57 (sameConfig)
- scenario: A custom strategy's options bag includes a URL for a canvas image, and the caller updates that option from one URL to another without snapshotting. URL instances pass isRecord but expose their address through prototype accessors. Comparing their enumerable string keys alone treats the two URLs as equal, so updateContainerConfig leaves the strategy using the old image.
- evidence: read
- severity: low
- fix: src/reconcile.test.ts
- size: function
- cause: arbitrary instances compared as plain option records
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
