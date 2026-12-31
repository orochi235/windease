## Overlapping removals can leave focus empty even though the next pane becomes visible
- where: src/store/focus/succession.ts:50 (succeedFocus)
- scenario: A root grid with one visible slot contains group A, pane B, and pane C in that order. Focus is inside A. Unregistering A hands focus to B based on the projected removal of A. A child departure hook then unregisters B before A leaves the grid. The nested successor search projects removal of B alone, so A still fills the only slot. It excludes A as a focus candidate but cannot see C, which becomes visible when both removals finish. Focus should pass to C.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts, src/focus/strategy-visibility.ts
- size: design
- cause: visibility projects one departure while candidate filtering tracks all departures
- confidence: likely

## A cascade can leave a stack pointing at the tab it just removed
- where: src/store/lifecycle.ts:430 (unregisterSubtree)
- scenario: A stack with fallback 'prev' contains A, B, then group C, which is active and holds the focused pane. Unregistering C first selects B when it hands off focus. A departure hook for C's focused child then calls setActiveChild on C while C is still in the stack. The final handoff skips fallback because C's parent has not changed, and C's destroy observer skips fallback because its removal is already in progress. The stack keeps activeId C and draws its first tab A, although its configured fallback for removal of the active last tab is B.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: fallback validity tracks only parent identity
- confidence: sure

## Removing a pane can leave its ID in a surviving ancestor's focus memory
- where: src/store/lifecycle.ts:524 (detachAndRemove)
- scenario: Root R contains group G, and G contains pane P. Focus P and then call blurAll, which keeps R's remembered pane. Unregister P and have G's departure hook unregister the now-empty G. P is already out of G's child order, so that nested removal does not visit P. P's removal then calls forgetFocus starting at the missing G, leaving R's lastFocusedId set to the removed P. If another pane is later registered under P's ID in R, it can inherit the old pane's successor preference without ever receiving focus.
- evidence: read
- severity: low
- fix: src/store/focus/succession.ts
- size: function
- cause: focus cleanup walks the ancestry after a hook can sever it
- confidence: sure

## An empty batch can throw when its destination was removed
- where: src/store/move/move-nodes.ts:38 (moveNodes)
- scenario: A bulk move uses a filtered selection and a previously chosen destination. The selection becomes empty and the destination closes before the caller submits. An empty move is covered as a no-op in src/store.moveNodes.test.ts, but destination lookup and validation run before the empty-run check, so the call throws NodeNotFoundError despite having no nodes to move.
- evidence: read
- severity: low
- fix:
- size: line
- cause: target validation precedes the empty-run return
- confidence: sure

## The batch move README promises source order for mixed-source selections
- where: src/store/move/move-nodes.ts:116 (moveNodes)
- scenario: A source lists A then B, another source holds C, and the selection passed to moveNodes is [B, C, A]. The README's batch-move description says the run lands in source order, but this batch lands as [B, C, A], reversing the two panes from the first source. The Store method documentation explicitly promises caller order for mixed sources, so the README needs the same qualification.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: README omits the mixed-source ordering rule
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/installation.ts
src/store/lifecycle.ts
src/store/locks.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
<!-- done: 5 findings, files read: 10 -->
