## Keyboard resize can act on a different grid seam than the one on screen
- where: src/react/AffordanceHandle.tsx:659 (AffordanceHandle onKeyDown)
- scenario: Focus the first column boundary of a tracked grid, then have the host insert or reorder panes while a throttled store still displays the previous layout. Press an arrow before publication. The grid reuses the index-based `track-x-0` ID for the new boundary and the keyboard path dispatches without a live participant check, so it can resize the replacement track based on the old handle's bounds. A stale key press should be declined, as the pointer path declines an event when the live affordance has different participants.
- evidence: read
- severity: medium
- size: function
- cause: keyboard dispatch omits the live affordance predicate
- confidence: sure

## In-place shadow slot reassignment leaves preset child order stale
- where: src/react/ParentContext.tsx:185 (useChildRegistry)
- scenario: Put two declarative panes under a web component with a shadow root using manual slot assignment. Assign them to the same slot in reverse order with `slot.assign(b, a)`, without rerendering the preset parent. The browser changes composed order and fires `slotchange`, but the registry watches only DOM child-list and attribute mutations. Its store order stays in the previous order. Even a later snapshot compares the panes by light-DOM order when they share a slot, so it cannot recover their assigned order.
- evidence: read
- severity: low
- size: function
- cause: slot changes and assigned-node sequence are absent from composed-order tracking
- confidence: sure

## A replacement node can inherit the destroyed node’s React state
- where: src/react/NodeRenderer.tsx:89 (NodeRenderer)
- scenario: In a store-driven editor, atomically unregister a pane and register and show a new pane with the same ID and kind. The committed tree still has the same React keys, so a hook-backed chrome editor keeps the old pane’s unsaved text and mount-scoped effects even though it now receives a newly created node. Replacing the node should remount its chrome while ordinary updates to the same node should retain it.
- evidence: read
- severity: medium
- size: function
- cause: chrome key tracks the store and ID but omits the node lifetime
- confidence: sure

## Container can pass an invalid axis to the drop hit test
- where: src/react/Container.tsx:549 (StoreContainer)
- scenario: Register a custom strategy whose config uses `axis: 'horizontal'`, then mount it through `<Container dropIntent={...}>` and drag onto it. Container casts the strategy’s arbitrary config to an x/y type and forwards the truthy string. The callback receives `'horizontal'` where its type promises `'x' | 'y'`, and the built-in resolver also receives the invalid axis if there is no callback. Container should fall back to axis inference for strategy-specific values, as the preset shell does.
- evidence: read
- severity: medium
- size: line
- cause: asserted config type substitutes for validating an axis
- confidence: sure

## A cross-parent split preview can paint underneath lower panes
- where: src/react/Container.tsx:771 (StoreContainer)
- scenario: Use a horizontal strip with `overflowMode: 'overlap'` and `raise: 'click'`, so overlapping panes with raw depth 0 get distinct CSS depths. Drag a pane from another container onto the top pane's cross-axis split band. The prospective half inherits the top pane's raw depth, but the arriving ID is missing from the paint-depth calculation because it is absent from the destination's store children. Its shade falls back to z-index 0 and can disappear under panes the split target already paints above.
- evidence: read
- severity: medium
- size: function
- cause: preview paint-depth calculation omits the incoming half
- confidence: sure

## Home and End can stop short of a seam’s endpoint during throttled updates
- where: src/react/AffordanceHandle.tsx:651 (AffordanceHandle onKeyDown)
- scenario: On a store with a notification window, press Left on a horizontal tracked-grid seam and then press End before the first resize publishes. If the seam moved from 100 to 92 and the maximum is 160, the handler sends 60 from the old bounds. Grid applies that to the current track and stops at 152. End should resolve against the live seam and reach 160.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: endpoint delta uses published bounds while resize applies to live geometry
- confidence: sure

## Strip bury can miss a push past the clamp before a resize publishes
- where: src/react/AffordanceHandle.tsx:316 (AffordanceHandle advanceBury)
- scenario: Drag a hide-enabled strip seam in a throttled store from 20px short of its clamp to the clamp, then push another 30px and release before publication. The first move reaches the clamp in truth. The second move still subtracts the old 20px of available travel, leaving only 10px of overshoot against the default 24px threshold. The victim stays visible even though the pointer moved 30px beyond the clamp.
- evidence: read
- severity: medium
- size: function
- cause: only workspace gestures retain immediate progress toward the endpoint between moves
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 7 findings, files read: 6 -->
