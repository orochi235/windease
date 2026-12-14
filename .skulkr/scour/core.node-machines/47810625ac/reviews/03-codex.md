## The pixel-ratio observer reads browser globals from core
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host in a browser calls the observer exported by core → core reads window.devicePixelRatio and calls window.matchMedia. The browser adapter should own those reads and listener registration.
- evidence: read
- severity: low
- fix: src/index.ts
- size: design
- cause: browser adapter implemented in a core module
- confidence: sure

## A failing first pixel-ratio callback leaves an active listener behind
- where: src/pixel-ratio.ts:58 (observePixelRatio)
- scenario: A canvas host uses the documented immediate callback to allocate a backing store, and allocation throws → the media query listener was already attached, and the caller never receives its teardown. Later display changes still call the failed subscription.
- evidence: read
- severity: medium
- fix: src/pixel-ratio.ts
- size: function
- cause: listener attached before a fallible subscription callback
- confidence: sure

## Directional moves treat an empty parent ID as missing
- where: src/move.ts:37 (resolveMove)
- scenario: A host uses asNodeId('') for its default root and registers focusable children under it → navigation can find a sibling, but resolveMove rejects every move from or into that parent. An existing parent with that ID should behave like any other.
- evidence: read
- severity: low
- fix: src/move.ts
- size: line
- cause: truthiness checks on parent IDs
- confidence: sure

## Removing a Zone's config prop wipes settings written by gestures
- where: src/reconcile.ts:101 (configPatch)
- scenario: Render a stack Zone with config={ { headerSize: 32 } }, then select another tab so the store writes activeId. Remove the config prop → configPatch returns undefined and updateContainerConfig replaces the whole config. Only headerSize should be removed, so the user-selected tab stays active.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: absent declaration sent as a replacement rather than a deletion patch
- confidence: sure

## Pin reconciliation can skip a newly registered child or check its former parent
- where: src/reconcile.ts:49 (reconcilePinned)
- scenario: In a store with publication throttling, register a child and reconcile its declared pin before the child has published → getNode returns undefined and the function treats the child as a root. If a published child is instead still shown under its old unlocked parent after a move, the function can pass its lock check and then throw when setPinned checks the new arrange-locked parent in truth.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: line
- cause: published membership used to guard a truth mutation
- confidence: sure

## A custom sort that omits an observed child produces an invalid permutation
- where: src/reconcile.ts:166 (reconcileChildOrder)
- scenario: A custom sort prioritizes children with a declared order and returns just those IDs, expecting unlisted children to retain their relative store order. For current children A and B, both observed, returning [A] produces [A, undefined] and setChildOrder throws. Missing children should fill the remaining slots in store order.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: fallback takes only unobserved children instead of all unplaced children
- confidence: sure

## A pinned child can split a batch even when a contiguous landing exists
- where: src/pinning.ts:69 (placeRunRespectingPins)
- scenario: Move A and B to index 0 of [X, P, Y], with P pinned at index 1 → the run takes free slots 0 and 2 and P separates A from B. Slots 2 and 3 can hold the run together while preserving the pin.
- evidence: read
- severity: medium
- fix: src/pinning.ts
- size: function
- cause: adjacency measured in the free-slot list instead of childOrder
- confidence: sure

## Moving left toward a pinned sibling can report success without moving
- where: src/move.ts:60 (resolveMove)
- scenario: In a horizontal row [A, P, B] with P pinned at index 1, Shift+Left on B plans a reorder at 1. The store searches forward from 1 and picks B's existing slot at 2. The move should resolve to a reachable slot to the left or return null if it cannot move in that direction.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: target's index used without resolving pin constraints in the requested direction
- confidence: sure

## The host keyboard-move example fails TypeScript null checking
- where: src/move.ts:19 (ResolveMoveInput)
- scenario: Paste the README or moving guide's resolveMove call into a strict TypeScript host → store.focusedId is NodeId | null, while from requires NodeId. The example needs to handle the no-focus state before invoking the resolver.
- evidence: read
- severity: low
- fix: README.md, src/guide/06-04-moving.stories.mdx
- size: line
- cause: documented call passes nullable focus directly
- confidence: sure

## The public sizing hint tells consumers strip ignores aspect
- where: src/node.ts:40 (NodeHints.aspect)
- scenario: A consumer wants a centered 2:1 pane in a horizontal strip. The hint docs say only justified honors aspect, but strip with crossAlign: 'center' already computes the pane's cross extent from it. The hint docs should expose the supported strip behavior.
- evidence: read
- severity: low
- fix: src/node.ts
- size: line
- cause: aspect documentation predates strip cross-axis alignment
- confidence: sure

## The rectangle contract says a legacy literal without z still compiles
- where: src/layout-types.ts:15 (Rect)
- scenario: A caller follows the Rect docs and passes { x: 0, y: 0, w: 100, h: 60 } as hand-built geometry → TypeScript rejects the missing z because the field is required. The public docs should require z on hand-built rectangles.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: line
- cause: comment preserves an obsolete optional-field contract
- confidence: sure

## Typed strategies lose their affordance metadata type on the fast preview path
- where: src/layout-types.ts:630 (LayoutStrategy.getDropPreview)
- scenario: A strategy declares LayoutStrategy<State, string, ResizeMeta> and shares its affordance renderer between regular layout and fast previews → layout returns Affordance<ResizeMeta> but the preview returns Affordance<unknown>. The strategy can accidentally emit incompatible metadata there, and a typed consumer must narrow or cast it before using the same renderer.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: line
- cause: preview signature omits the strategy's metadata type argument
- confidence: sure

## Structural config equality can match an inherited key against an own key
- where: src/same-config.ts:20 (sameConfig)
- scenario: Compare a parsed JSON config containing only an own "__proto__" key with value {} against { gap: 8 } → equal own-key counts and lookup through Object.prototype make the predicate return true. The distinct config declarations should compare unequal.
- evidence: read
- severity: low
- fix: src/same-config.ts
- size: line
- cause: prototype-chain membership used for own-key equality
- confidence: sure

## A directional plan can reorder the wrong parent before a throttled move publishes
- where: src/move.ts:37 (resolveMove)
- scenario: With notifyMs configured, publish A and B in the same row, then imperatively move A to a different row. Before publication catches up, resolve a directional move from A toward B and immediately apply it → the plan says reorder in the old row, but applyMove reorders A in the new row. No tree mutation took place between resolution and application. The resolver should reject outdated geometry or validate the plan against current membership.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: published parent used to plan a truth mutation without checking membership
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

<!-- done: 14 findings, files read: 12 -->
