## The affordance test driver exposes half of a paired resize to store listeners
- where: src/test-utils/dispatch-strategy-affordance.ts:48 (dispatchStrategyAffordance)
- scenario: Drive an ordinary paired strip seam in the fixture helper with a listener on the left pane's placement change. Strip returns two patches without an atomic hook, so the listener runs after the left patch and sees the old right size. A listener can also move the right pane out and make the helper skip its write. ContainerHost transacts multiple proposals and delivers the notification with both sizes committed.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: transaction selected only by the atomic hook
- confidence: sure

## The affordance test driver skips stale targets and applies the surviving subset
- where: src/test-utils/dispatch-strategy-affordance.ts:23 (dispatchStrategyAffordance)
- scenario: Use paired strip fixture geometry captured before one pane moves to another container. The strategy proposes both resize patches, but the helper silently drops the moved pane and changes the remaining pane's size. ContainerHost rejects the batch if either proposed pane is already outside the parent.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: stale membership filtered per proposal
- confidence: sure

## The packing contract accepts reversed map order for ordinary scroll layouts
- where: src/test-utils/pack-contract.ts:205 (describePackContract)
- scenario: A packer computes correct rects but reverses its map entries on unsorted, unrotated, gap-zero scroll layouts that overflow vertically. The gap-zero contract tests check the number of rects, their dimensions, spacing and depth, while the iteration-order assertions cover other inputs such as the exact-fit row, sorting and bounded mode. This regression passes even though output must stay in input order.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: geometric order tested in place of iteration order
- confidence: sure

## Floating wrapper projection and commit disagree when a replace hook keeps state unchanged
- where: src/tear.ts:586 (floatWrapProjection)
- scenario: Register a floating strategy whose positions are entirely implicit. Leave `keys` empty, omit `floats` because all children float, and return undefined from `replace` because the slot has no state to relabel. Stack onto a content-sized pane measured at 240×160 with a 100×80 preferred size. Acceptance projects a wrapper with preferred size 240×160. The commit sees neither placement keys nor a replacement state, so the wrapper keeps 100×80 after it mounts. An acceptance hook inspecting the prospective wrapper's preferred size judges a different item.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: different tests for whether an incumbent floats
- confidence: sure

## Float commit can bypass a resize lock on its recalculated patch
- where: src/tear.ts:313 (floatNode)
- scenario: A custom float hook writes position and adds a `size` patch for an incumbent pinned in the last slot, where the custom layout has a smaller extent. Refloat a resize-locked pane pinned in the first slot of that same parent. Preflight sees the first-slot pin and validates only position. The same-parent move reorders the pane to the end and updates its pin index, so the callback sees the last-slot pin and applies size with force. The resize lock should reject the actual patch and roll back the reorder.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preflight validates a different patch from commit
- confidence: sure

## A content-sized incoming pane loses its known dimensions when inverting a float position
- where: src/tear.ts:389 (evaluateFloatPlacement)
- scenario: Use the documented host `floatNode` call without a size to move a content-sized pane from a mounted ContainerHost to a warped floating desktop with a tilt pass. The source host knows the pane's measured size. The incoming LayoutItem is built without that measurement, so Warp falls back to the preferred size or to its point inversion. After the destination measures the pane, size-aware projection shifts the drawn corner away from `at`. Both projection and commit need the source measurement when constructing the incoming item.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resident-only measurement projection
- confidence: sure

## Wrapping an implicit desktop window can shift its cascaded position
- where: src/tear.ts:627 (prepareFloatSlot)
- scenario: In a desktop with cascade enabled, stack its first implicit window onto its second. The incumbent had no explicit x/y and desktop has no release hook, so the wrapper receives no position patch. Removing the first window changes the incumbent's cascade slot from the second to the first, and the wrapper jumps to the origin instead of occupying the replaced window's slot. Desktop exposes `hasImplicitPosition` and `place` to persist such rendered positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot preservation requires state release even for implicit placement
- confidence: sure

## Repositioning without a viewport discards the saved geometry for the next wrap
- where: src/tear.ts:324 (floatNode)
- scenario: Use a headless floating strategy with placement slot keys and a release hook, like the indexed-slot strategy in `src/tear.test.ts`. Float a pane with a viewport, reposition the same pane through the documented call with only `at`, then stack onto it. The second float overwrites the saved viewport with undefined even though the strategy installation is unchanged. With no host, the wrapper inherits the old slot key without relabeling it, then release deletes that slot from state. The wrapper loses its placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optional viewport overwrites prior geometry
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 8 findings, files read: 5 -->
