## Rotated overflow clips admit drops on fully clipped descendants
- where: src/dnd/DragController.ts:241 (eachClip)
- scenario: An ancestor rotated by 30 degrees clips its local x axis with `overflow-x: clip; overflow-y: visible`. Put a registered descendant wholly beyond the ancestor's right clip edge but within the page. The matrix mixes x and y, so the horizontal clip is omitted and the descendant can claim a drop in its bounding box. It should never be hittable there.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: screen-axis clips cannot represent an oblique clip edge
- confidence: sure

## A synchronous controlled drop can commit a destination the admission check would refuse
- where: src/dnd/DragEngine/commit/apply.ts:157 (commitOrder)
- scenario: Use the synchronous store-writing order callback pattern in the controlled-order tests, without `storeOrderCommit`. The drop onto B passes admission, then its owner moves the pane into C as an overflow destination. If C has `config.accepts: false`, the direct store move succeeds and the outer drop commits. The redirect admission used for strategy hooks and store-backed owners should also guard this synchronous change.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/controlledOrder.ts
- size: design
- cause: admission runs against the proposed move before the host callback writes
- confidence: sure

## A landing-only change can leave the published preview stale at a resting pointer
- where: src/dnd/DragEngine/engine.ts:520 (takeSample)
- scenario: A mounted strategy's `land` assigns the incoming pane a placement based on the host viewport. In a headless engine, give the target a fixed screen bounds callback and change its host's layout viewport while the pointer rests. The trial tracks the changed viewport and reruns, but if the acceptance, seam, and reported screen geometry stay the same, subscribers receive no new drag state. A subscriber can keep drawing the old landing placement until the pointer moves.
- evidence: read
- severity: medium
- size: function
- cause: preview comparison is limited to order-control registration changes
- confidence: likely

## Trial writes can switch the registration that decides acceptance
- where: src/dnd/DragEngine/accept/check.ts:269 (admitsOutcome)
- scenario: Layer two headless registrations over the same destination. The upper layer is present while the destination is empty and refuses the dragged pane through its policy. The lower layer stays present and allows it. The upper layer supplies the hover, but the trial inserts the pane before resolving the policy, making that layer absent and selecting the lower policy. The drop goes through even though the registration that offered it refused. The policy from the offered layer should judge the prospective items.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts, src/dnd/DragEngine/accept/trial.ts
- size: function
- cause: effective registration is resolved again against the already-mutated trial tree
- confidence: sure

## A dissolved destination's policy can count a pane the drop hid
- where: src/dnd/DragEngine/accept/check.ts:88 (promotedChild)
- scenario: Use the tested insert into an auto-unsplitting destination from its auto-pruning only child. When the arriving pane is promoted to the outer container, have that container's landing hook hide it. The normal admission row excludes panes hidden by a landing hook, but the dissolved destination's fallback still supplies the promoted pane to its policy and counts it toward the cap because it still has a membership. The visibility rule should apply to the fallback too.
- evidence: read
- severity: low
- size: line
- cause: promoted-child fallback checks membership without checking lifecycle
- confidence: likely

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

<!-- done: 5 findings, files read: 15 -->
