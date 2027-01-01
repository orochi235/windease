## Neighbor resizing can shrink an overflowing scroll pane without growing its fill neighbor
- where: src/layout/strip/drag/admission.ts:145 (seamPlan)
- scenario: In a 200px strip with scroll overflow and neighbor resizing, place a 300px fixed pane before an uncapped placement.fill pane. The fill pane starts at 0px. Drag the seam left 20px. The scroll budget tracks the fixed pane's request while it exceeds the viewport, so the proposed 280/20 trade renders as 280/0 and moves the seam anyway. Neighbor mode should conserve the pair's rendered total.
- evidence: read
- severity: medium
- size: function
- cause: fill trade eligibility ignores the intrinsic overflow budget
- confidence: sure

## An end-aligned seam with a negative gap ignores drags that should expose its covered follower
- where: src/layout/strip/drag/admission.ts:256 (endLeftResize)
- scenario: End-align fixed widths 150px and 50px in a 300px scroll strip with a -100px gap. The seam starts at x=300 because the first pane sets the occupied right edge. A 10px left drag proposes growing the follower to 60px, which leaves the seam at x=300 and is discarded. Growing the follower to 110px would put the seam at x=290 with the follower ending at the same right edge. The initial 50px of covered width should be included when converting seam travel into a width change.
- evidence: read
- severity: medium
- size: function
- cause: assumes the following pane already sets the occupied right edge
- confidence: sure

## A stepped seam stalls when its leading pane cannot absorb the followers’ rounding drift
- where: src/layout/strip/bounds.ts:44 (reachAfter)
- scenario: In a 300px strip with step 10, store widths 100/100/100 and set the three minimums to 110/95/95. The first pane is deliberately stored below its floor, which explicit size supports. Growing it to 110 requests 110/95/95 after squeeze. Unlike the ruled example, the first pane cannot absorb the -10 rounding drift because it is now at its own floor. The allocator splits the drift across the followers and renders 110/95/95. The ceiling counts only one 5px remainder, caps the first pane at 105, and prevents the reachable 10px move.
- evidence: read
- severity: low
- size: function
- cause: assumes a single follower can absorb rounding drift
- confidence: sure

## The overshoot option documents a hide lock as blocking destruction
- where: src/layout/strip/config.ts:43 (StripConfig.overshoot)
- scenario: A caller sets overshoot to destroy and gives a pane lock.hide. The option comment says that pane never arms and its seam clamps. Dragging past its floor can still arm and destroy it because the hide lock applies to overshoot hide, and destruction is gated by lock.destroy.
- evidence: read
- severity: low
- size: line
- cause: option documentation omits which action the lock gates
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 4 findings, files read: 7 -->
