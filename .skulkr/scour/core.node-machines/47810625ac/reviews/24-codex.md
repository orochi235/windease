## Pixel ratio observation reads browser globals from a core module
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host imports the public observer and subscribes → the core module reads window.devicePixelRatio and installs a MediaQueryList listener itself. The observer should work through a DOM adapter; the documented headless import should remain available.
- evidence: read
- severity: low
- fix: src/index.ts, src/pixel-ratio-dom.ts
- size: function
- cause: Browser observer implemented outside the DOM adapter boundary
- confidence: sure

## Removing a declared hint leaves it active on the node
- where: src/reconcile.ts:88 (reconcileHints)
- scenario: A Panel declares hints={{ maxSize: { w: 240, h: 600 } }} and later renders hints={{}} to remove its ceiling → setHints receives an empty merge patch and the strip continues capping the panel at 240px. The binding needs to clear fields it previously declared and has since dropped, while preserving fields it never owned.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts
- size: function
- cause: Merge patch has no previous declaration
- confidence: sure

## Adding inner config drops live options for strategies without a config spec
- where: src/reconcile.ts:194 (reconcileOptions)
- scenario: A Zone uses desktopStrategy around a custom icon layout with no configSpec. The strategy has a live flat iconSpacing option written through updateContainerConfig. When the Zone first declares config.inner, reconciliation leaves iconSpacing flat because forwardedFlatOptionKeys contains no keys. Desktop now supplies only config.inner to the icon layout, which loses the live spacing. The same option should carry across the scope change.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: function
- cause: Missing option schema treated as an empty set of forwarded keys
- confidence: sure

## Keyboard transfer commits after release listeners invalidate the destination plan
- where: src/move.ts:315 (applyMove)
- scenario: Resolve a keyboard transfer into a visible container with accepts.max set to 3 and two visible children. A node.transitioned listener responding to the source entering releasing shows a third, previously hidden, child. The transfer still inserts a fourth visible child. The last ADMIT_MOVE call ran before releasing and moveOne's post-release checks omit destination policy and the planned slot.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/transit.ts
- size: function
- cause: Keyboard admission runs before the release notification
- confidence: sure

## Pane depth normalization can put a lower pane's handle above a higher pane
- where: src/paint-rank.ts:29 (placedPaintDepths)
- scenario: A custom strategy emits overlapping panes at z=10 and z=10.5, and a drag affordance at z=10 for the lower pane. In a Container without raise, the panes are painted at 0 and 1 while the handle is painted at 10, so it can intercept a pointer over the upper pane. Pane and affordance depths need the same mapping.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: Depth mapping covers only placements
- confidence: sure

## Different URL values compare equal in a strategy config
- where: src/same-config.ts:58 (sameConfig)
- scenario: A custom layout reads an URL option through its URL properties, such as the query parameter for a tile source. Updating config from new URL('https://example.com/?tiles=a') to new URL('https://example.com/?tiles=b') is treated as equal because both URLs have zero enumerable own string keys. Store.updateContainerConfig suppresses the change and the strategy continues reading the previous source.
- evidence: read
- severity: low
- fix: src/same-config.ts
- size: function
- cause: Record equality applied to objects with internal value state
- confidence: sure

## Stateful layouts can promise a state the host passes as undefined
- where: src/layout-types.ts:556 (LayoutStrategy.initialState)
- scenario: A custom LayoutStrategy<{ ratio: number }> defines layout using state.ratio but omits initialState. The declaration and registry entry typecheck. A freshly registered container with the default absent state invokes layout with undefined and the dereference fails. The strategy type should require a seed when its state parameter excludes undefined.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/index.ts
- size: design
- cause: Optional initializer independent of the declared state type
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

