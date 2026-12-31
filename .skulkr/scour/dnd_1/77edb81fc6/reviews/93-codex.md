## A tear can use a float strategy that the destination has already replaced
- where: src/dnd/DragEngine/accept/planned.ts:40 (plannedDrop)
- scenario: On the final commit attempt for a tab tear, a headless destination's contentPoint callback switches the container from desktop to grid while translating the cursor. The plan has already captured the desktop strategy. The site recheck sees the same source parent and lifecycle identities and accepts the plan, so floatNode can write desktop coordinates into a grid destination. The tear should be discarded once its floating destination changes.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts
- size: function
- cause: site revalidation omits the tear strategy
- confidence: sure

## Wrapper naming can retarget a split to a replacement pane
- where: src/dnd/DragEngine/accept/planned.ts:40 (plannedDrop)
- scenario: A host's makeSplitId callback replaces the incumbent with a new visible pane with the same ID under the same parent, such as when the host reloads a document pane during the callback. The recheck matches the source and parent lifecycle tokens but never compares the incumbent token. The trial can offer a split of the replacement pane even though the pointer selected the previous pane. The offer should be discarded and sampled again.
- evidence: read
- severity: low
- size: line
- cause: incumbent identity omitted from structural site revalidation
- confidence: sure

## A store-backed order owner registered during release can bypass admission of its writes
- where: src/dnd/DragEngine/commit/apply.ts:162 (commitOrder)
- scenario: In a frame-scheduled engine, a release-time insertion resolver installs the first storeOrderCommit owner while commitDrop re-resolves the pointer. The controlled test sees the new live owner, but hasStoreOrderControl was copied before the resolver ran. The host-only branch admits the bare proposed order and then calls that owner, whose callback can reverse the order even when the accept policy rejects the reversed order. The owner's actual result should be checked and rolled back on refusal.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: copied owner summary paired with live registry
- confidence: sure

## A tear can take its body size from a different mounted view after a ref changes
- where: src/dnd/DragController.ts:911 (preferSourceView)
- scenario: A tab drag begins in a wide view of a stack and reads its body placements. The host retargets a registered element getter to a narrower mounted view of the same stack while leaving the registration in place. The source target cache still includes the registration selected for the original element. Its callbacks now read the narrower view and float the tab at that view's size. The initiating element should keep supplying geometry as long as a layer still represents it.
- evidence: read
- severity: medium
- size: function
- cause: dynamic element bindings cached by registration revision alone
- confidence: sure

## Files read
src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts
<!-- done: 4 findings, files read: 15 -->
