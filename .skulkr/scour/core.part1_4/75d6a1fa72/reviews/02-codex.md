## Flow insertion and cell reservation can be requested on the same drop
- where: src/layout-types.ts:72 (LayoutCell)
- scenario: A custom grid's cellAt returns { col: 1, row: 0, before: 'fixed', flowBefore: 'flowed' }. Both ordering fields typecheck. The drop planner follows flowBefore, commits an ordinary insertion with clearCell, and silently discards the explicit cell and its before target. The return type should require the strategy to choose one drop action.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts, src/layout/grid/drop.ts, src/layout/preview-items.ts, src/dnd/DragEngine/commit/plan.ts
- size: design
- cause: one shape represents two mutually exclusive drop actions
- confidence: sure

## A strategy can declare narrower hook input IDs than the host actually passes
- where: src/layout-types.ts:761 (LayoutStrategyHooks.depart)
- scenario: A strategy declares LayoutStrategy<State, 'left' | 'right'> because those are the only placements it returns. Its layout omits other children and its depart hook calls a cleanup handler from a table keyed by its two declared IDs. The registry accepts the strategy. Once its state is persisted, moving an omitted child named 'notes' out invokes depart('notes', state), which calls an undefined handler. The hook needs to accept every child ID the host can send. The same type parameter narrows host-supplied IDs in renameChild, navigate and canAccept.
- evidence: read
- severity: low
- size: design
- cause: placement result IDs also narrow host-supplied inputs
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 2 findings, files read: 5 -->
