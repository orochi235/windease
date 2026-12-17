## The pixel ratio observer reads browser globals from a core module
- where: src/pixel-ratio.ts:23 (observePixelRatio)
- scenario: A canvas host subscribes in a browser → the core module exported by src/index.ts reads window.devicePixelRatio and registers a media query listener. The DOM adapter boundary requires those operations to live in an adapter. A headless host invoking the same export also receives no initial callback despite the documented subscription contract.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser subscription implemented in a core module
- confidence: sure

## Switching a grid wrapper from flat to nested options discards resized tracks
- where: src/reconcile.ts:136 (configPatch)
- scenario: A desktop wrapping a resizable grid starts with flat grid options. Drag a column seam so the grid writes flat tracks.cols, then rerender the preset with the grid options under inner. The old tracks remain in the outer bag and innerConfig now reads only inner, so the grid reverts the resized columns. The option format change should retain the gesture-owned track sizes while applying the new declaration.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: function
- cause: nested reconciliation only seeds from the live nested bag
- confidence: sure

## Flattening wrapper options drops gesture-owned axes of a partially declared tracks bag
- where: src/reconcile.ts:164 (configPatch)
- scenario: Declare a desktop grid's inner.tracks.rows as [80], then drag the column seam so live inner.tracks also has cols [120, 80]. Switch to flat options declaring tracks.rows as [90]. The entire live tracks entry is skipped during migration and the column sizes reset. The explicit row update should preserve the column sizes written by the gesture.
- evidence: read
- severity: medium
- size: function
- cause: option migration checks track ownership at bag granularity
- confidence: sure

## A sibling keyboard reorder bypasses acceptance rules applied to a pointer reorder
- where: src/move.ts:158 (resolveMove), src/move.ts:234 (applyMove)
- scenario: Give a strip accepts: false, or register a drop policy that refuses a proposed ordering. Dragging one pane onto its sibling in the same strip is refused by checkAccept. With the same pane focused, Shift plus the arrow toward its sibling returns a reorder plan and applies it. The keyboard path should honor the same destination rule for this rearrangement.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: sibling branch skips destination acceptance
- confidence: sure

## A saved move plan can move a newly mounted pane that reused the source ID
- where: src/move.ts:228 (applyMove)
- scenario: A host uses resolveMove to offer a delayed move command for pane A. Before applying it, a React rerender unmounts A and mounts a new pane with the same ID in the same source slot. With the destination untouched, the saved plan passes the membership, position and visibility checks and moves the replacement. A command for the original registration should expire when that registration ends.
- evidence: read
- severity: low
- size: design
- cause: plans retain IDs without registration identity
- confidence: sure

## A strategy can declare required state without supplying an initializer
- where: src/layout-types.ts:539 (LayoutStrategy.initialState)
- scenario: Register a custom LayoutStrategy<{ selected: string }> whose layout reads state.selected, and mount its container without persisted state. The implementation typechecks without initialState, but the host forwards undefined on the first layout and the read throws. The type should require an initializer for this strategy or expose undefined on the unseeded layout path.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: design
- cause: optional initializer paired with a nonoptional state contract
- confidence: sure

## Config equality silently drops updates to map-valued custom options
- where: src/same-config.ts:37 (sameConfig)
- scenario: A custom layout uses a Map from item ID to its configured width. Replace the map in the config with a new Map changing a width from 120 to 160. Both maps have zero enumerable own keys, so declaration reconciliation and direct updateContainerConfig both decide the config is unchanged. The strategy should receive the new width.
- evidence: read
- severity: low
- size: function
- cause: non-record objects compared through enumerable record keys
- confidence: sure

## Colliding declared pins republish an unchanged sibling order on every reconcile
- where: src/reconcile.ts:73 (reconcilePinned)
- scenario: Two panels declare pinned={0}. The first holds slot 0 and the second resolves to slot 1. Every subsequent reconcile of the second panel retries slot 0. The reorder path creates and publishes a fresh parent record even though the actual order and both pins are unchanged. Once the second panel already holds the resolved slot, reapplying the same declaration should be a no-op.
- evidence: read
- severity: medium
- fix: src/store/pins.ts, src/store/move/reorder.ts
- size: function
- cause: no-op check compares the requested index before pin routing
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

<!-- done: 8 findings, files read: 13 -->
