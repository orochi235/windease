## Pin shifts on removal are omitted from reorder events or reported from the wrong index
- where: src/store/move/order.ts:35 (arrange)
- scenario: A parent has [A, B, P] with P pinned at index 2. Move A elsewhere. P is clamped to index 1 in [B, P], but the removal path compares against the already compacted [B, P], so it emits no reorder for P. In [A, P, B] the same removal leaves P fixed at index 1 but emits a reorder for P from index 0. The pin's event should reflect its actual old and new slots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal events compare against an intermediate order
- confidence: sure

## Direct reorder can edit a grid cell on a destroyed node
- where: src/store/move/reorder.ts:25 (reorderInParent)
- scenario: Send the supported raw lifecycle destroy event to a registered grid child, then call reorderInParent on it. Its record and order slot still exist, so the call moves it and can clear its cell. The equivalent same-parent moveNode and moveNodes calls reject that source as destroyed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: direct reorder skips the move-source lifecycle check
- confidence: sure

## Moving a floating pane out of a wrapped stack can switch its active tab
- where: src/store/move/move-node.ts:119 (moveOne)
- scenario: A floating strategy wraps a stack with fallback 'next', child order [A, F, B], and configured activeId F. F is floating, so A is the tab actually shown. Moving F out with moveNode passes its visible lifecycle to fallback after its membership changed, so fallback treats F as the selected tab and switches to B. moveNodes([F], ...) captures source stack eligibility before moving and leaves the selected tab alone.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: single move loses source stack eligibility before fallback
- confidence: sure

## Auto-unsplit rolls back a removal when the remaining record is destroyed
- where: src/store/move/settle.ts:83 (coalesceParent)
- scenario: In a nested autoUnsplit group with children A and B, send B a raw lifecycle destroy, then unregister A or move A out. B remains in childOrder. Auto-unsplit tries to move B, assertMoveSource throws move-source-unavailable, and that error rolls back the requested removal. A destroyed record cannot be promoted, so the automatic coalescence needs to skip it and let A leave.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: line
- cause: coalescence treats a terminal record as a promotable survivor
- confidence: sure

## Cascade teardown can leave a newly registered descendant orphaned
- where: src/store/lifecycle.ts:327 (unregisterSubtree)
- scenario: Unregister a container whose strategy depart hook registers a replacement child when an old child is destroyed. The hook runs inside the transaction while the parent is still live, and the new child's registration succeeds. The cascade has already collected its descendant list, so it deletes the parent and commits with the new child still pointing to the deleted parent.
- evidence: read
- severity: high
- fix:
- size: function
- cause: descendant snapshot spans hooks that can change subtree membership
- confidence: sure

## Cascade teardown emits duplicate unregisters for descendants a hook already removed
- where: src/store/lifecycle.ts:330 (unregisterSubtree)
- scenario: While unregistering a group with children A and B, the group's depart hook for A unregisters B as part of closing a paired pane. B's nested unregister emits node.unregistered. The outer cascade later visits B's now-missing record, detachAndRemove returns immediately, and the cascade emits node.unregistered for B again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cascade emits from its original list after a no-op detach
- confidence: sure

## Batch move skips source cleanup for a pane redirected by an earlier departure hook
- where: src/store/move/move-nodes.ts:168 (moveNodes)
- scenario: Batch move A and B from S to T. S's depart hook for A routes B onward to U with moveNode, which sees B already in T and runs T's departure hook. When the outer batch reaches B, it is absent from T, so the loop skips emitMoved and S's depart hook for B. A strategy in S that keeps per-pane state, such as the holding strategy in src/store.participants.test.ts, is left holding B even though B departed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source cleanup depends on continued destination membership
- confidence: sure

## Landing dispatch still includes a pane destroyed by a departure hook
- where: src/store/participants.ts:87 (landOn)
- scenario: Move a pane to a hosted assigned pager. During the move the source's depart hook sends the pane a raw lifecycle destroy. The terminal record still reports the pager as its parent, so landOn hands it to the pager's land hook and the pager overwrites its placement.page, announcing a placement change after destruction. A destroyed pane is no longer an eligible arrival.
- evidence: read
- severity: low
- fix:
- size: line
- cause: residency check ignores lifecycle state
- confidence: sure

## Files read

src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts

<!-- done: 8 findings, files read: 10 -->
