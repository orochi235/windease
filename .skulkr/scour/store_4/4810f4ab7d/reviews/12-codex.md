## Store views expose writable aliases to node metadata and activity
- where: src/store/view.ts:109 (View.getMeta, View.getActivity)
- scenario: A policy updates an existing title with `view.getMeta(id).title = 'Renamed'`, or a host updates `store.getActivity(id).busy` inside a transaction that later throws. Both assignments typecheck and change the stored bag directly. They skip the policy mutation guard, record replacement, publication and rollback, so a title or activity value can change without any observer hearing of it and can survive the throw.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/node.ts
- size: design
- cause: mutable return types expose the stored bags
- confidence: sure

## Splitting a tab on another page loses its saved selection
- where: src/store/wrap.ts:457 (transferWrappedSelection)
- scenario: An assigned pager wraps a stack. Page 1 contains tabs A and B in that order, and its inner config explicitly selects B. While page 0 is shown, call `splitInto(source, B, ...)` to replace B with a strip. The wrapper inherits B's page, but the selection check filters B against the currently shown page, so the inner config keeps the removed B's ID. Returning to page 1 selects A instead of the replacement strip.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: current-page eligibility filters an explicit saved selection
- confidence: sure

## A cached structural drop keeps a floating target's old measured size
- where: src/store/wrap.ts:184 (stackNodes), src/store/wrap.ts:325 (splitInto)
- scenario: Use the content-sized floating target and width-checking `canAccept` strategy in `src/dnd/DragEngine.intent.test.ts`. Hover to stack onto the 250 px target, then update its measured width to 300 px through `host.setNaturalSize` and hover over the same target again. The cached trial still offers a wrapper with a 250 px preferred width and accepts it. A fresh trial, including the check at drop time, offers 300 px and refuses it. The same untracked input path also reads the viewport when wrapping a desktop window at an implicit cascade position.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/trial.ts
- size: function
- cause: float wrapping reads external measurements outside the trial's dependency tracking
- confidence: sure

## Wrapping a fallback tab overwrites the selection of a hidden tab
- where: src/store/wrap.ts:457 (transferWrappedSelection)
- scenario: A stack without a fallback policy has active tab A and visible tab B. Hide A, so the stack shows B but keeps `activeId: A`. Split another pane onto B. The wrap writes the replacement's ID into `activeId` because B was the visible fallback. Showing A again now leaves the split selected, even though A was the saved active tab and the split only replaced B.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: visible fallback is treated as the saved selection
- confidence: sure

## Files read

src/store/trial.ts
src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 4 findings, files read: 5 -->
