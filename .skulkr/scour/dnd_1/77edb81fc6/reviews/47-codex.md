## An insert can bypass the destination's rejection when the destination auto-unsplits
- where: src/dnd/DragEngine/accept/check.ts:82 (admitsOutcome)
- scenario: Use the dissolving-destination setup from DragEngine.structural-safety.test.ts. The source is the sole child of an autoPrune group, and that group is the sole child of an autoUnsplit destination under an outer root. Insert the source into the destination with accepts: false set on it. The trial moves the source, prunes the group, and promotes the source to the root. Because the destination no longer exists, admission returns true without checking its config or acceptPolicy. The destination's refusal should leave the original tree intact.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: acceptance constraints lost when the trial removes the destination
- confidence: sure

## An accept policy can mutate live nested node data even when it refuses the drop
- where: src/dnd/DragEngine/accept/check.ts:283 (policyVerdict)
- scenario: Extend the metadata ranking example in DragEngine.live-admission.test.ts to store the ranking in an incumbent pane's meta instead of the target's config. In acceptPolicy, narrow item.meta.ranking with Array.isArray, sort it, and return false. The adapter shallow-copies meta, and policyVerdict only copies options. Sorting edits the live nested array outside write.ts, so the rejected hover leaves the pane's metadata changed without a journal entry or notification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: policy arguments share nested node data with store truth
- confidence: sure

## An unsplit survivor loses its measured size in the destination's admission check
- where: src/dnd/DragEngine/accept/check.ts:181 (itemsIn)
- scenario: Drag one child from a two-pane autoUnsplit group into the group's parent. The surviving child is content-sized and measured in the group's host. Admission sees the survivor in the outer parent, looks for its measurement under the outer parent's ID, and gets undefined. A policy such as the measured-width limit in DragEngine.accept.test.ts can accept an oversized survivor, even though the survivor's original measurement is available and the preview adapter looks it up in the original host.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: measurement lookup assumes only the dragged node can change parents
- confidence: sure

## A changed content measurement leaves a refused insertion stuck until the cache clears
- where: src/dnd/DragEngine/accept/outcomes.ts:30 (DropTrials.reuseOrRun)
- scenario: Use a content-sized pane and an accept policy that caps its measured width. Hover an insert seam while the pane is above the cap, then let its content shrink while the cursor stays on that seam. The natural-size reader can return a smaller width without a store write, but equivalent hover samples and release reuse the cached refusal. The release exits before commit can test the new measurement.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts, src/dnd/DragController.ts
- size: design
- cause: trial cache ignores measurements held outside the store
- confidence: sure

## Visiting every insertion seam retains a quadratic number of order entries
- where: src/dnd/DragEngine/accept/outcomes.ts:40 (DropTrials.reuseOrRun)
- scenario: Drag a pane through a long, stable strip with a custom insertion resolver. Each distinct seam that changes the order produces a cached trial reader holding a full prospective childOrder, and all those readers remain live until the store changes, registrations refresh, or the session ends. A sweep of N seams in a strip of N panes retains O(N²) child IDs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded cache of full order snapshots per seam
- confidence: sure

## Ending a headless drag leaves accumulated edge-scroll travel in the scroller
- where: src/dnd/DragEngine/engine.ts:623 (DragEngine.clear)
- scenario: A headless ScrollTarget accumulates subpixel travel in by and discards it in reset, as the target API allows. Cancel at the edge before moving a whole pixel. The engine clears scrollTargetId without calling reset, and the next drag at that edge inherits the previous drag's partial step. The DOM controller explicitly clears its accumulators, so the same sequence behaves differently there.
- evidence: read
- severity: low
- fix:
- size: line
- cause: teardown drops the scroll owner before resetting it
- confidence: sure

## A trial can reuse a collapse admission answer after the referenced target changes policy
- where: src/dnd/DragEngine/accept/verdicts.ts:26 (AcceptVerdicts.answer)
- scenario: In a container using collapse({ to: 0, dragTo: 24 }), let layout ask whether an empty rail can accept the drag, and cache true. Update the rail's registered acceptPolicy to refuse. Before layout asks about the rail again, sample an insertion into the surrounding container whose canAccept depends on the rail's collapsed extent. The trial reads the kept true, so it sees 24px. A kept answer is never marked for rechecking, even though an outside-trial query now returns false and would give the rail 0px.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: design
- cause: kept acceptance answers lack store and target-registration invalidation
- confidence: likely

## A nested strategy registry can render one strategy while DnD consults another
- where: src/dnd/DragEngine/accept/check.ts:239 (admitsTarget)
- scenario: Mount a DragProvider under a registry that maps an ID to an unrestricted grid, and mount a destination under a nested registry that maps the same ID to a strategy whose canAccept refuses the arrival. The mounted host uses the inner registry. Admission reads the registry captured by the DragProvider, so it accepts the arrival. Tear size has the same lookup mismatch for a source stack, even though the code that recognizes a stack already consults its mounted host.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts, src/dnd/DragEngine/tree.ts
- size: function
- cause: strategy lookup uses the drag provider's registry instead of the layout host's
- confidence: sure

## A release can commit to a target that moved away during the release notification
- where: src/dnd/DragEngine/engine.ts:585 (DragEngine.commitDrop)
- scenario: On the release sample, a synchronous drag-state subscriber opens an inspector and moves the hovered target away from the release point. In a headless host this can be a bounds callback reading the new layout, with refreshHoverGeometry queued on its frame scheduler. The registration stays present and its resolver keeps the same identity. The commit guard returns true without checking the current bounds or rerunning hit testing, so the pane drops into the target that just moved away.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release validity checks resolver identity but omits live hit geometry
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 9 findings, files read: 13 -->
