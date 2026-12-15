## The core pixel-ratio module reads and subscribes to the browser window
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A browser canvas host calls the exported observer → core code reads window.devicePixelRatio and registers a MediaQueryList listener even though browser reads and writes belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts, src/pixel-ratio.test.ts
- size: function
- cause: browser observer in a core module
- confidence: sure

## A keyboard transfer reports a pinned slot it cannot land in
- where: src/move.ts:113 (resolveMove)
- scenario: The focused pane is in a left zone and navigation to the right selects the right zone's first pane, which is pinned at index 0 → resolution reports a landing at 0, but applying the plan inserts at index 1. A host using the documented split between resolution and application previews the wrong slot.
- evidence: read
- severity: medium
- size: function
- cause: requested index exposed as the resolved destination
- confidence: sure

## A saved keyboard move can take a different pane's slot
- where: src/move.ts:75 (resolveMove), src/move.ts:130 (applyMove)
- scenario: Resolve a rightward move of A toward B in order [A, B, C], then let the host reorder to [A, C, B] while showing the proposed destination → applyMove moves A into C's newly occupied slot at index 1. It should follow the resolved target or refuse a stale plan before moving.
- evidence: read
- severity: medium
- size: design
- cause: move plan retains an index without the target identity or order revision
- confidence: sure

## A strategy with required state can omit its initializer and receive undefined
- where: src/layout-types.ts:537 (LayoutStrategy.initialState)
- scenario: A custom LayoutStrategy<{ ratio: number }> supplies layout that reads state.ratio, omits initialState, and is registered for a fresh container → it typechecks, but the host passes undefined on the first layout and the property read throws. The strategy contract should require initialization when the state type excludes undefined.
- evidence: read
- severity: medium
- size: design
- cause: optional initializer paired with a required state type
- confidence: sure

## A Date passed as the whole config is treated as an empty patch
- where: src/same-config.ts:5 (isRecord)
- scenario: A custom strategy uses a Date as its config, which the config input types accept. Updating a container configured with Monday to Tuesday → updateContainerConfig takes the record-merge branch and spreads Monday and enumerates Tuesday, both of which have no own enumerable fields, so the stored config becomes {}. A non-record config should be replaced with Tuesday.
- evidence: read
- severity: low
- size: function
- cause: record guard includes Date instances
- confidence: sure

## A first nested config declaration overwrites independent live options
- where: src/reconcile.ts:117 (configPatch)
- scenario: A binding starts with an undefined declaration while the live grid config already has tracks.cols written by a resize. It declares only tracks.rows on the next reconcile → configPatch returns the entire incoming patch before it can merge the nested tracks bag, so the declared rows overwrite the live columns. Starting with an empty declaration preserves the columns for the same update.
- evidence: read
- severity: low
- size: function
- cause: absent previous config bypasses nested field diffing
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

<!-- done: 6 findings, files read: 12 -->
