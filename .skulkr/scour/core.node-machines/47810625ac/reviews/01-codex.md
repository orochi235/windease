## A throwing initial pixel-ratio callback leaves a media-query listener installed
- where: src/pixel-ratio.ts:59 (observePixelRatio)
- scenario: A canvas host uses the documented subscription to initialize and resize its renderer, and initialization throws. The change listener was already installed and the call exits before returning teardown. The listener keeps retaining the failed host and can call it again on the next ratio change. A failed subscription should detach.
- evidence: read
- severity: medium
- size: line
- cause: listener armed before an unguarded initial callback
- confidence: sure

## The core pixel-ratio module reads browser globals
- where: src/pixel-ratio.ts:21 (observePixelRatio)
- scenario: A browser host imports the core observer and calls it. The core module directly reads window.devicePixelRatio and installs a MediaQueryList listener. These operations belong in a DOM adapter under the repository's core boundary, even though the server guard makes the function inert headlessly.
- evidence: read
- severity: low
- fix: src/index.ts, src/pixel-ratio-dom.ts
- size: design
- cause: browser adapter implemented in the core module
- confidence: sure

## Config equality can match an own key against an inherited property
- where: src/same-config.ts:20 (sameConfig)
- scenario: A custom strategy accepts a JSON config dictionary keyed by user-provided names. A host replaces a declaration parsed from {"gap":8} with one parsed from {"__proto__":{}}. Both have one own key, and the inherited __proto__ on the old object reads as an empty object. Equality reports no change, so reconcile skips the update and leaves gap in effect.
- evidence: read
- severity: low
- size: line
- cause: inherited property lookup in own-key comparison
- confidence: sure

## Directional move planning ignores lock suspension
- where: src/move.ts:39 (resolveMove)
- scenario: A host wraps directional planning and application in the public withLocksSuspended helper to arrange a workspace containing a move-locked pane. resolveMove returns null based on the stored lock bits even though applyMove's store operations permit the move in the same scope. The resolver should consult the same effective locks as the mutation.
- evidence: read
- severity: low
- size: function
- cause: raw lock reads in place of effective permission checks
- confidence: sure

## The documented directional move example fails when checked with strict null checks
- where: src/move.ts:17 (ResolveMoveInput)
- scenario: Copy the README or Moving guide example passing store.focusedId directly to resolveMove. The getter is NodeId | null, while the input requires NodeId, so the example fails to compile. The example should narrow focus before planning.
- evidence: read
- severity: low
- fix: README.md, src/guide/06-04-moving.stories.mdx
- size: line
- cause: nullable focus getter passed to a required node input
- confidence: sure

## Rect documentation promises a depth field can be omitted when the type requires it
- where: src/layout-types.ts:14 (Rect)
- scenario: A custom layout author follows the exported type's JSDoc and supplies hand-built x/y/w/h rectangles with no z. TypeScript rejects them. The v2 README explicitly requires z, and the type documentation should tell the author to use z: 0 for a planar layout.
- evidence: read
- severity: low
- size: line
- cause: outdated optional-depth documentation
- confidence: sure

## NodeHints documentation tells strip users that aspect is ignored
- where: src/node.ts:41 (NodeHints)
- scenario: An author puts an aspect hint on a card in a strip with crossAlign: 'center'. The exported comment says only justified honors it and strip always stretches, but strip derives cross extent from the aspect. The comment should describe when strip honors the hint.
- evidence: read
- severity: low
- size: line
- cause: documentation predates strip cross alignment
- confidence: sure

## Removing a Zone's config prop clears gesture-owned configuration
- where: src/reconcile.ts:102 (configPatch)
- scenario: A Zone declares only { headerSize: 32 } for a stack. The user switches tabs, writing activeId into the store. The next render omits config altogether. The patch becomes undefined, so updateContainerConfig replaces the entire config and the stack falls back to its first child. Only the previously declared headerSize should be removed.
- evidence: read
- severity: medium
- size: function
- cause: absent next declaration replaces the whole config
- confidence: sure

## Batch insertion splits a moving run around a pin even when it fits together
- where: src/pinning.ts:72 (placeRunRespectingPins)
- scenario: Move two panes into the front of a container ordered [X, P, Y], with P pinned at index 1. The first two available indices are 0 and 2, so the result is [A, P, B, X, Y]. The run can stay together at indices 2 and 3 without shifting the pin, as promised by the helper's contiguous-run behavior.
- evidence: read
- severity: medium
- size: function
- cause: slicing the free-index list without checking adjacency
- confidence: sure

## Keyboard move advertises an action when a pinned end pane blocks all movement
- where: src/move.ts:60 (resolveMove)
- scenario: In a two-pane row [A, B], pin B at index 1 and press Shift+Right on A. Navigation resolves B, and resolveMove returns a reorder plan at 1. The store preserves B's pin and puts A back at 0, while the focus binding consumes the key. A host using the documented plan-to-enable pattern also enables a move that cannot change the order.
- evidence: read
- severity: low
- size: function
- cause: requested sibling index treated as a reachable destination
- confidence: sure

## Preview results discard the strategy's declared affordance metadata type
- where: src/layout-types.ts:630 (LayoutStrategy.getDropPreview)
- scenario: A custom strategy declares LayoutStrategy<State, string, SeamMeta> and emits handles with typed metadata in layout. Its fast preview can return the same handle with an incompatible meta payload and still typecheck, because DropPreview defaults its metadata to unknown. ContainerHost passes those handles through to the normal affordance path. The preview signature should enforce the same metadata type as layout.
- evidence: read
- severity: low
- size: line
- cause: strategy metadata type parameter omitted from DropPreview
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

<!-- done: 11 findings, files read: 12 -->
