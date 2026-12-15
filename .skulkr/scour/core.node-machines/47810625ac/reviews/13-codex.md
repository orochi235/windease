## The pixel-ratio observer reads browser state from the core
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A browser canvas host subscribes through the core export → the core module reads window.devicePixelRatio and installs a MediaQueryList listener. These browser reads and subscriptions belong in a DOM adapter under the repository's boundary.
- evidence: read
- severity: low
- fix: src/index.ts, src/pixel-ratio-dom.ts
- size: function
- cause: DOM adapter placed in core
- confidence: sure

## A deferred keyboard reorder can move the pane in the opposite direction
- where: src/move.ts:175 (applyMove)
- scenario: Resolve Right for A in [A,B,C], previewing B's slot at index 1. Before applying, a host order update produces [C,B,A]. B still occupies index 1, so applying the saved plan moves A left to produce [C,A,B]. The plan should expire when the source has moved to the other side of its destination.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: stale source position
- confidence: sure

## Keyboard moves can use a pane that was hidden after planning
- where: src/move.ts:175 (applyMove), src/move.ts:203 (applyMove)
- scenario: Resolve a move of A toward visible sibling B, hide B while keeping it in childOrder, then apply the previewed plan. The sibling path still reorders against B. In either branch, hiding A before apply also leaves all the source checks satisfied. A saved keyboard move should expire when its moving pane or its navigation target is now hidden.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: membership checks omit live visibility
- confidence: sure

## Keyboard resolution proposes transfers that controlled departure will refuse
- where: src/move.ts:73 (resolveMove)
- scenario: A tab is the last child of an auto-pruning group. Its grandparent has controlled child order, and the arrow targets a pane in a separate container. Resolve with orderControlFor as FocusProvider does. The plan is returned and FocusProvider consumes the key, but applyMove's controlsDeparture guard refuses the transfer because it would remove the group from the controlled grandparent. Resolution should refuse the same move before previewing it or consuming the key.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: departure control checked only on commit
- confidence: sure

## Saved keyboard reorders ignore a changed sibling-reorder policy
- where: src/move.ts:172 (applyMove)
- scenario: Resolve a keyboard reorder in a flow container that uses preserveStoreOrder, then switch its host to a sort that owns sibling order before applying. Pass the same live allowsSiblingReorder resolver as at resolution. applyMove ignores it and mutates or proposes an order that a fresh resolution would refuse.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: apply omits allowsSiblingReorder
- confidence: sure

## Changing a regular expression in a custom strategy config is silently ignored
- where: src/same-config.ts:21 (sameConfig)
- scenario: A host supplies a custom strategy with a filter option and changes its config from { filter: /^inbox/ } to { filter: /^archive/ }. Both regular expressions have zero enumerable own keys, so both declarative reconciliation and an imperative config patch treat them as equal. The strategy keeps filtering with the old expression.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: structural comparison treats opaque objects as empty records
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
