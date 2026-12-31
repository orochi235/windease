## Unregistering a pane can leave its ID in an ancestor's focus memory
- where: src/store/focus/succession.ts:131 (forgetFocus)
- scenario: Focus and blur a pane inside a nested container. Attach a strategy whose depart hook calls removeContainer on that nested container when its final pane leaves. Unregister the pane. The hook runs after its slot is removed, so removeContainer succeeds. Focus cleanup then stops at the surviving parent record because it no longer has the container capability, leaving the grandparent's lastFocusedId pointing to the removed pane.
- evidence: read
- severity: low
- fix:
- size: line
- cause: focus cleanup uses container capability to decide whether the membership chain continues
- confidence: sure

## A pane redirected away and back by a departure hook lands twice
- where: src/store/move/move-node.ts:146 (moveOne)
- scenario: Move a pane from A to B. A's depart hook redirects that pane from B to C and then from C back to B using ordinary store moves. The C-to-B move calls B's land hook. When the outer move resumes, its identity-and-parent check passes and it calls B's land hook again for the same residency. A strategy that appends IDs on land and filters them out on depart ends up with two entries for one pane. The batch path has the same check.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: design
- cause: the arrival check tracks registration and parent but cannot distinguish successive visits to the same parent
- confidence: sure

## Move fallback can overwrite a new tab selected by a departure hook
- where: src/store/move/move-node.ts:140 (moveOne)
- scenario: A stack shows A with B next and fallback set to next. As A moves away, its depart hook registers and shows C in the source stack and explicitly selects C. The outer move computes the old selection with the pre-move sibling list and the current config. C is absent from that list, so A is treated as the active tab and fallback selects B, overwriting the hook's selection. Batch moves use the same fallback.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: fallback mixes the old sibling list with a selection written during departure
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

<!-- done: 3 findings, files read: 10 -->
