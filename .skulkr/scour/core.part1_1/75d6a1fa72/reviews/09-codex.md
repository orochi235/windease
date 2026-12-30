## Paint containment is skipped on a body that supplies viewport overflow
- where: src/clip-box.ts:106 (pointInVisibleBox)
- scenario: A normal page leaves root overflow visible and gives its body `content-visibility: auto`. A registered container that extends beyond the body's paint clip can still report a hit there because the body is skipped altogether. Viewport propagation of overflow does not remove the body's separate paint containment.
- evidence: read
- severity: medium
- size: line
- cause: treating paint containment as viewport overflow
- confidence: likely

## Cancel leaves a later clamped result from a controlled resize in place
- where: src/drag-log.ts:87 (watchAnswers)
- scenario: A controlled pane starts at 100px. Two pointer moves propose 125px and 145px before the owner writes either value. The owner applies the queued proposals in order, clamping them to 120px and 140px. The observer attributes 120px to the latest proposal and stops observing. Escape then treats the current 140px as an external edit and leaves it instead of restoring 100px.
- evidence: read
- severity: medium
- size: design
- cause: one pending handoff per pane with no way to associate delayed answers with proposals
- confidence: sure

## A controlled resize can leave store listeners behind after its control is removed
- where: src/drag-log.ts:75 (watchAnswers)
- scenario: Register a placement control on an existing core pane and have its callback decline a resize by leaving placement unchanged. End the gesture and unsubscribe the placement control while keeping the pane registered. The pending handoff retains the proposed value and both listeners until the pane is unregistered or someone changes one of its proposed keys. Detaching the control or destroying its host should release the observation.
- evidence: read
- severity: low
- fix: src/container-host/placement.ts, src/container-host/host.ts
- size: function
- cause: pending handoffs have no control teardown path
- confidence: sure

## Cancel refuses to restore other panes when a newly locked pane has nothing left to undo
- where: src/drag-log.ts:424 (undoDrag)
- scenario: Resize two strip neighbors, then have the host set the first pane's width to a new value and take its resize lock. Press Escape. The first pane's width is already an external edit that `putBack` would preserve, but the preflight rejects the entire undo and leaves the second pane at its drag width. Only an actual restore blocked by the lock should stop the undo.
- evidence: read
- severity: medium
- size: function
- cause: lock preflight checks historical participation instead of the writes cancel would make
- confidence: sure

## Distinct declined resize proposals accumulate throughout a gesture
- where: src/drag-log.ts:203 (chain)
- scenario: A controlled resize callback keeps the pane at its old size while the user moves the seam through hundreds of different widths. Each distinct width retains an offer, its patch, and its lifecycle reference. Each additional move copies and scans the accumulated history, even though the owner has accepted none of it. The repeated-value deduplication leaves growth and per-move work dependent on the number of widths visited.
- evidence: read
- severity: low
- size: design
- cause: unanswered proposals deduplicated by value without a bound or acknowledgment
- confidence: sure

## A promotion preview gives the arriving survivor its old parent during slot capture
- where: src/drop-departure.ts:104 (beforePromotion)
- scenario: Move a pane from its sole-child auto-prune wrapper into the enclosing auto-unsplit group. The group will then lift the pane into its own parent's slot. During the preview, the group's order contains that pane, but a read of the pane still reports the pruned wrapper as its parent. A headless host filtering children by their membership in the group excludes the pane, so a collapse policy can size the group as empty when computing its inherited floating slot. Actual slot capture runs after the move and sees the pane as a member of the group.
- evidence: read
- severity: low
- size: function
- cause: pre-promotion projection rewrites child order without projecting the arriving membership
- confidence: likely

## Pointer layouts continue to react inside an ancestor's clipped-away region
- where: src/clip-box.ts:102 (pointInVisibleBox)
- scenario: Put an observed container under a wrapper styled with `clip-path: inset(0 50% 0 0)`. Change the wrapper's clip while the pointer rests over the newly cut-away half. `observePointer` rechecks the pointer against the same rectangular box and still passes it to the strategy. The portion removed by the ancestor's clip path should stop receiving pointer-driven layout effects.
- evidence: read
- severity: low
- size: function
- cause: ancestor clipping checks only overflow and paint containment
- confidence: sure

## Files read

src/child-sort.ts
src/clip-box.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts

<!-- done: 7 findings, files read: 8 -->
