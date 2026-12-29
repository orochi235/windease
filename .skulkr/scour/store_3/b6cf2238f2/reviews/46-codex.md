## Assigned-page fallback can mistake a tab on the next page for the tab that departed
- where: src/store/move/settle.ts:219 (departureSelection)
- scenario: An assigned pager wraps a stack with fallback 'prev' and no explicit activeId. Its order is [A, B, C], with A and B on page 0 and C alone on page 1, which is showing. Move C out. The candidate page clamps to 0 and the reconstructed previous active tab becomes A, so fallback is skipped and A shows. C was the active tab before the move and B is its nearest eligible predecessor.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: post-departure page membership reused for previous selection
- confidence: sure

## A replacement slot can pin a different node registered under the incoming ID
- where: src/store/replace-slot.ts:114 (captureSlot.restore)
- scenario: Unsplit a one-child group that holds a pin. The target's custom land hook unregisters the promoted child and registers another node with the same ID in that container. The subsequent slot restore sees the matching ID and parent and moves and pins the replacement node using the vanished child's slot. The hook's newly registered node should keep its own order and pin state.
- evidence: read
- severity: medium
- fix: src/split/apply.ts
- size: function
- cause: delayed restore validates membership by ID without checking record identity
- confidence: sure

## A sibling pruned during automatic promotion can leave its parent stuck at one child
- where: src/store/move/settle.ts:84 (coalesceParent)
- scenario: An autoUnsplit group P has an autoUnsplit child G with two panes and an autoPrune child H with one pane. Remove a pane from G. While the survivor is landing in P, P's land hook removes H's last pane. H is pruned, but its request to settle P is discarded because G's promotion has marked P as coalescing. G then leaves its replacement slot while that guard is still active. P is left holding just the survivor and never gets the coalescence triggered by H's removal.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: design
- cause: a genuine nested child loss is dropped by the replacement recursion guard
- confidence: sure

## Settling an old source can dissolve a newly registered group with the same ID
- where: src/store/move/settle.ts:39 (settle)
- scenario: Move a pane out of a nested container with a mounted depart hook. The hook unregisters the old source, creates a new autoUnsplit container under the same ID, and populates it with one child. The outer move then settles that ID and promotes the new group's child. The new group's first child was just registered and it has never lost a child, so it should remain intact.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: post-hook source settlement carries bare IDs across container replacement
- confidence: sure

## Files read

src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts

<!-- done: 4 findings, files read: 8 -->
