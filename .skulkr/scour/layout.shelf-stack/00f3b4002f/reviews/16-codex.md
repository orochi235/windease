## A seam without a bury action can still destroy a pane
- where: src/layout/seam-bury.ts:200 (commitBury)
- scenario: A headless host keeps the armed victim ID, then gets a fresh affordance for the same seam after the app disables overshoot. Calling commitBury with that current affordance unregisters the victim and its subtree because a missing bury is treated like an explicit destroy action. The current affordance authorizes no bury and the call should return false.
- evidence: read
- severity: high
- size: line
- cause: missing bury descriptor defaults to destruction
- confidence: sure

## A stale bury can affect a pane that has left the seam
- where: src/layout/seam-bury.ts:200 (commitBury)
- scenario: A custom host arms a seam on pane A, then moves A into a different container before release. Calling the public commit helper with the old seam and A will still unregister A in destroy mode or hide A in hide mode. The hide branch checks the victim's current parent but never ties it to the seam, and the destroy branch makes neither check. A stale gesture should leave the moved pane alone.
- evidence: read
- severity: medium
- size: function
- cause: commit trusts the victim independently of live seam participants
- confidence: sure

## Bury restoration can erase a placement edit on the other axis
- where: src/layout/seam-bury.ts:229 (commitBury)
- scenario: Start a horizontal strip seam drag with an 80px height in placement.size.h. After the drag writes size.w, the host updates size.h to 120px while the gesture is still active. Release an armed hide. The written set identifies the whole child, so restoration replaces its whole size object with the captured object and returns height to 80px. The hide should undo the drag's width while preserving the independent height edit.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/container-host/placement.ts
- size: design
- cause: gesture write tracking is per child and restoration is per placement key
- confidence: sure

## Shelf measures withheld text at a different width from the width it packs
- where: src/layout/shelf.ts:36 (keepWrappingWidths)
- scenario: A host supplies a height-measured card with natural size 180×80 and preferred size 100×80. In a bounded 180×60 shelf, packing uses the measured 180px width and withholds the card because it is too tall, but reports 100px as the width for measuring it offscreen. Text that fits at 180px wraps more at 100px. If the host then grows the bin to a height that would fit the original card, the narrower probe can keep the card withheld. Its height should be measured using the width selected by the packing policy.
- evidence: read
- severity: medium
- size: line
- cause: withheld measurement reverses the natural and preferred size precedence
- confidence: likely

## Destroy buries bypass a parent arrange lock
- where: src/layout/seam-bury.ts:200 (commitBury)
- scenario: A headless host arms a strip's destroy seam, then the app sets lock.arrange on the parent before release. The public commit helper still unregisters the victim because the destroy branch returns before the parent lock check used by the hide branch. The parent lock should refuse the seam action in both modes.
- evidence: read
- severity: medium
- size: function
- cause: destroy returns before validation shared by seam actions
- confidence: sure

## Files read

src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 5 -->
