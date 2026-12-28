## Each acceptance check gives the trial cache a unique key
- where: src/dnd/DragEngine/accept/trial.ts:127 (trialFor)
- scenario: Move a pane within the same insertion slot on successive pointer samples, or ask for the preview immediately after an accepted hover. Each call creates a new naturalSizeOf closure, even without a measurement provider. reuseOrRun keys on that closure, so each call runs the store trial and host policies again, and preview can receive a different answer from the hover it is meant to share.
- evidence: read
- severity: high
- fix: src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: per-call measurement wrapper used as cache identity
- confidence: sure

## Tear commit can reject the same intent the release sample accepted
- where: src/dnd/DragEngine/commit/drop.ts:24 (commitDrop)
- scenario: A parent host supplies childPoints while a preview displaces a nested floating target. Its resolver accepts the mapped point over the target's body and rejects the corresponding raw point over its border. candidateFor uses hit.point, so the release sample accepts a tear. commitDrop calls the resolver again with the raw cursor and rejects before its mapped stillUnderPointer check can run.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: line
- cause: redundant intent check uses raw cursor coordinates
- confidence: sure

## A stack plan can commit into a different parent after its ID callback moves the incumbent
- where: src/dnd/DragEngine/commit/drop.ts:28 (commitDrop)
- scenario: At release a needed new stack ID calls the host maker, which moves the onto-child from one descendant container of the hovered zone into another. checks.ready accepts the new site because the child remains in the hovered branch, but the plan still names the old parent. The stack writer uses the old parent for strategy registration and docking, while dropStack discovers the new parent and wraps there. A stack plan whose destination changes should be discarded or rebuilt, as the hover trial already does.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts, src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: refreshed drop site is never compared with planned parent
- confidence: sure

## Controlled store commits can leave an order the destination policy expressly refuses
- where: src/dnd/DragEngine/commit/apply.ts:116 (applyDrop)
- scenario: Use the reversing storeOrderCommit from the controlled-order tests, with order [a,b,c] and a drag placing c at index 0. Give the drop target an acceptPolicy that requires c first. Admission sees the provisional [c,a,b], so hover accepts and release commits. The callback writes [b,a,c], which the policy would refuse. Store-writing callbacks are reversible and their result should be admitted before commit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: admission runs before the controlled store writer
- confidence: sure

## Starting another drag from a shadow notification can leave two frame loops
- where: src/dnd/DragController.ts:377 (DragController constructor subscriber)
- scenario: A drag-shadow observer cancels the drag when its source root is added, and the teardown notification starts a replacement drag, the same re-entry pattern exercised by the shadow-teardown test. The replacement drag schedules its frame, then the first drag's subscriber returns from syncDragShadows and schedules another frame, overwriting the tracked handle. Both callbacks can keep rescheduling while the replacement drag is active.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: line
- cause: frame scheduling resumes after a reentrant shadow callback
- confidence: sure

## A shadow observer can receive a root addition after the drag has ended
- where: src/dnd/DragController.ts:427 (publishDragShadow)
- scenario: Register two shadow observers. While publishing an added root to the first observer, it cancels the drag. The nested teardown withdraws the root from both observers, then the original loop tells the second observer to add the root. Consumers that install listeners for present roots can keep them after teardown because the final notification incorrectly says the root is present.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: shadow notification loop ignores reentrant session changes
- confidence: sure

## Admission checks the requested container after a landing hook moves the pane elsewhere
- where: src/dnd/DragEngine/commit/apply.ts:76 (applyDrop)
- scenario: Drop into an uncontrolled inbox whose strategy land hook routes arriving panes to an uncontrolled destination using store.moveNode. The routed destination has `config.accepts: false`. The store move permits this config because it is drag-only. applyDrop detects the changed parent but refuses it only when that parent has an order control. Admission then asks the inbox about its remaining children, and the gesture commits the pane into the destination that refuses drops.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: final parent is checked for control ownership only
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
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

<!-- done: 7 findings, files read: 14 -->
