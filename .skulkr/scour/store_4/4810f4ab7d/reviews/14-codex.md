## Metadata and activity reads expose mutable store state
- where: src/store/view.ts:109 (View.getMeta and View.getActivity)
- scenario: A host starts with a node whose metadata is `{ title: 'Inbox' }`, then assigns `store.truth.getMeta(id).title = 'Archive'` inside a transaction that throws. The assignment typechecks and updates the live record in place, so the edit survives rollback and bypasses change notification. The published view also exposes its backing bags, so a caller can change what a published record says without going through publication.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/node.ts
- size: design
- cause: writable bag types backed by store records
- confidence: sure

## A wrap preview can keep a floating pane's old measured size
- where: src/store/wrap.ts:184 (stackNodes), src/store/wrap.ts:325 (splitInto)
- scenario: Hover a structural drop onto a content-sized floating pane, then let that pane's ContainerHost measure a larger natural size while the pointer stays over the same drop site. Both wrap paths seed the new group's preferred size from prepareFloatWrap. That helper reads the float host's viewport and natural-size map directly. Those reads never reach the trial's input tracker, and the accept path's measured-item check can read only the projected wrapper ID, which has no measurement of its own. With the same drop plan and store version, the reused outcome can keep the old wrapper dimensions while a fresh commit uses the new measurement.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/trial.ts
- size: function
- cause: untracked host measurements during wrap projection
- confidence: likely

## Hover trials rebuild the entire node map when a source group dissolves
- where: src/store/write.ts:207 (NodeRanks.settle)
- scenario: Drag a tab out of a two-tab autoUnsplit group in a store with many unrelated roots. On each distinct candidate index that needs a fresh accept trial, the trial removes the old group when it promotes the other tab. Restoring that one group marks the ranks stale, and undo spreads, sorts, clears and repopulates every node in the store. Hover work therefore grows with unrelated roots even when the source and destination have only a few items.
- evidence: read
- severity: medium
- fix: src/store/trial.ts, src/store/store.ts
- size: design
- cause: restoring one deleted entry reconstructs the whole map
- confidence: sure

## A promise-returning trial reports success before its operation finishes
- where: src/store/trial.ts:72 (runTrial)
- scenario: An internal caller passes an async callback that sets a title, awaits a promise, then sets another title or throws. The generic callback signature accepts it. The trial rolls back the first write and returns `ok: true` with the pending promise as its result. The continuation runs after trial mode has ended, so its second write reaches the real store and its rejection is never represented as a trial refusal. The store already has a synchronous callback contract for ordinary transactions.
- evidence: read
- severity: low
- size: design
- cause: trial callbacks can return promises
- confidence: sure

## Nested previews can reuse versions from discarded trial trees
- where: src/store/trial.ts:107 (runTrial)
- scenario: A host with two drag engines reads the second engine's accepted preview from a policy run during the first engine's drop trial. The inner preview is cached against the speculative version reached after the outer trial's writes. The outer trial restores the old version. Another outer candidate can reach the same speculative version after the same number of writes to different records. If the second drag's plan and measurement inputs still match and the host has made no interim query, it can reuse the earlier decision and written-record overlay over the new outer candidate's tree.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/store/view.ts
- size: design
- cause: equal version numbers for different speculative trees
- confidence: likely

## Files read

src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 5 findings, files read: 5 -->
