## Truth map traversal skips nodes added during traversal
- where: src/store/write.ts:202 (TruthNodeMap.#iterate)
- scenario: Start iterating store.truth.nodes while A is registered, then register B before exhausting the iterator. B is omitted even though a Map iterator visits entries appended before exhaustion. The same snapshot of keys causes nodes.forEach to miss an entry registered by its callback.
- evidence: read
- severity: low
- fix:
- size: design
- cause: early snapshot of map keys
- confidence: sure

## Strict split counts a pane twice when extracting it from the target group
- where: src/store/wrap.ts:301 (splitInto)
- scenario: A visible horizontal strip group contains panes A and B, each with a minimum width of 100 px, and automatic unsplit is disabled on the group. Call splitInto(A, group) along x with a strict size of 220 by 200. The captured limits require 100 px for A and 200 px for the group, so admission throws NoSpaceError. In the final tree the group contains only B, so the two resulting panes require 200 px altogether and fit.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: pre-move aggregate floor reused after extracting a child
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 2 findings, files read: 4 -->
