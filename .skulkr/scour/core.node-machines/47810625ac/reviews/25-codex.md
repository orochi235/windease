## The pixel-ratio observer reads browser globals from a core module
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host uses the documented observer. The core module reads window.devicePixelRatio and calls window.matchMedia directly, although browser reads and listeners belong in the DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser observation lives in a core module
- confidence: sure

## A keyboard transfer can commit after a release listener invalidates the destination
- where: src/move.ts:315 (applyMove)
- scenario: Resolve a keyboard move into a zone with two visible children and accepts.max set to 3. In the source transit's releasing subscription, lower the zone's accepts.max to 2 with updateContainerConfig. The admission closure has already run, and moveNode's post-release checks cover structural validity and locks only. The keyboard transfer still lands as the third child.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/transit.ts
- size: function
- cause: keyboard admission checked before the synchronous transit release notification
- confidence: sure

## Layout without a DragProvider loses measured sizes when checking keyboard moves
- where: src/move.ts:129 (admitsMove)
- scenario: Render a content-sized pane with Container and enable keyboard navigation without a DragProvider. A destination strategy's canAccept uses natural width to decide whether the pane fits. The first-party ContainerHost has measured the pane, but FocusProvider supplies naturalSizeOf only when a drag controller exists. The keyboard path finds the strategy through focusHost and passes no measurements, so the same pane can be accepted with a smaller preferred width or refused as unmeasured.
- evidence: read
- severity: medium
- size: line
- cause: host fallback resolves the strategy but omits the host's measurement
- confidence: sure

## Fractional pane depths can place background handles above the panes
- where: src/paint-rank.ts:35 (placedPaintDepths)
- scenario: A custom strategy places overlapping panes at z=10.5 and z=11.5 and returns a hit affordance behind them at z=5. A Container without raise enabled remaps the panes to CSS depths 0 and 1 while the affordance retains 5. The obscured affordance becomes visible and can intercept clicks through the foreground pane.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: placement depth normalization excludes affordances sharing the same paint stack
- confidence: sure

## Adding an inner declaration drops live options of a custom strategy without a config spec
- where: src/reconcile.ts:215 (reconcileOptions)
- scenario: Wrap a custom strategy in desktopStrategy. The custom strategy builds layout from a flat density setting written by a toolbar through updateContainerConfig and omits the optional configSpec. When the host adds an inner declaration for another setting, reconciliation migrates only spec-listed flat keys. The density stays at the outer level where desktop's nested forwarding no longer reads it, so layout reverts to its default.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: design
- cause: optional schema treated as a complete list of forwarded keys
- confidence: sure

## Changing a URL-valued strategy option leaves the old URL in the store
- where: src/same-config.ts:58 (sameConfig)
- scenario: A custom strategy takes a URL object inside its config bag and reads its pathname to select a layout preset. Change the declaration from new URL('https://example.com/list') to new URL('https://example.com/board'). URL objects have no enumerable string keys, so the two compare equal and the config reconciliation skips the update. The store supports runtime config values and requires JSON-safe values only when persisting to JSON.
- evidence: read
- severity: low
- size: function
- cause: structural comparison treats objects with internal state as plain records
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
