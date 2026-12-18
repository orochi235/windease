## Rolling back a removal makes a live node iterator revisit records
- where: src/store/write.ts:211 (NodeRanks.settle)
- scenario: Iterate `store.truth.nodes` and, while processing a node, try an unregister-and-replace transaction that removes it and then fails on a duplicate registration. Catch the failure and continue the iteration. The rollback clears and reinserts the whole Map, so the iterator visits already processed nodes again. If the same failed replacement is attempted on every revisit, the loop never finishes. A failed operation should leave a traversal of the original tree able to finish.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/store/view.ts
- size: design
- cause: rollback rebuilds the Map behind active iterators
- confidence: sure

## Wrapping a collapsed pane activates a zoom the layout had ignored
- where: src/store/wrap.ts:454 (transferWrappedSelection)
- scenario: A strip has `zoom: 'empty'`, and the collapse policy collapses its empty group named `empty`. The strip ignores that zoom. Split a pane from another container onto the empty group, with a policy that collapses only that empty group. The wrap transfers the ignored zoom to the new open strip and maximizes it, hiding unrelated siblings. The split should replace the collapsed slot without turning on zoom.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: selection transfer checks the configured zoom ID without checking whether zoom is effective
- confidence: sure

## A failed transaction leaves trial caches keyed to the abandoned tree
- where: src/store/write.ts:144 (Journal.undoTo)
- scenario: During a drag, set a metadata flag in a transaction, then update hover so an accept policy that reads that flag caches a refusal. Throw to roll back the transaction. On the next pointer move within the same drop slot, the plan and measurements match and the restored store still has the version of the tentative metadata write. DropTrials reuses the refusal even though the flag is gone and the policy would now accept.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/store/transaction.ts, src/store/trial.ts
- size: function
- cause: undo changes the tree without invalidating its speculative version
- confidence: sure

## Metadata and activity selectors allow unjournaled writes to store records
- where: src/store/view.ts:109 (View.getMeta, View.getActivity)
- scenario: A caller uses the typed selector result as a writable record, for example `store.truth.getMeta(id).title = 'Renamed'` inside a transaction. This writes directly into the live node. The change survives a throw, keeps the old node identity, and sends no change notification. The selector return type should reject such writes. The same issue affects the activity bag.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/node.ts
- size: design
- cause: read selectors expose mutable aliases to the live bags
- confidence: sure

## A split preview keeps the old desktop cascade position after resize
- where: src/store/wrap.ts:325 (splitInto)
- scenario: Set a hand split preview onto the second implicitly positioned window of a desktop with cascade wrapping enabled. Start with a viewport so narrow that the second window wraps to x=0, then widen it enough to fit at the normal cascade offset. The preview keeps the wrapper's explicit x=0 from the first trial, while a fresh split places it at the cascade offset. The call to prepareFloatWrap reads the viewport directly, so the cached trial sees neither a changed measurement nor a changed store version.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/trial.ts
- size: function
- cause: floating slot preparation reads untracked host measurements
- confidence: sure

## Wrapping on a later page scans the same tab list for each earlier tab
- where: src/store/wrap.ts:460 (transferWrappedSelection)
- scenario: An assigned pager wraps a stack and is showing the last page. With no explicit activeId, split the first tab on the shown page while the preceding pages hold most of the registered tabs. For each preceding tab, selection.includes rebuilds and filters the entire sibling list to learn that the tab is off-page. A split hover trial pays quadratic work before asking canAccept. The page's eligible tabs can be computed together.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: per-tab eligibility checks each rebuild the page projection
- confidence: sure

## Files read

src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 6 findings, files read: 5 -->
