## Floating saves an outdated fixed size for docking
- where: src/tear.ts:326 (floatNode)
- scenario: Tear a tab whose fixed placement size is 240×160 while a synchronous transit-releasing listener resizes it to 320×200. The float clears the current size but saves the pre-release value for docking. Docking then restores 240×160 and loses the newer resize. A size first added during releasing is left in place and overrides the requested tear size instead.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: placement and size metadata reuse a pre-release snapshot
- confidence: sure

## Wrap acceptance sees the old slot key while the actual wrapper receives a new one
- where: src/tear.ts:549 (floatWrapProjection)
- scenario: Use the documented custom float hook pattern exercised by the indexed-slot fixture in src/tear.test.ts, where place returns a placement slot equal to its new id. During a stack or split hover, an accept policy sees the incumbent's inherited slot, while prepareFloatWrap calls place for the wrapper and writes a different slot. A policy that checks whether the slot exists in its current allocation, or whether it is reserved, can accept or refuse based on a slot the wrapper never uses.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: design
- cause: wrap projection omits placement returned by the float hook
- confidence: sure

## Preparation ignores mounted natural sizes when float callers omit an internal callback
- where: src/tear.ts:263 (floatNode)
- scenario: Mount a ContainerHost with a visible content-sized child and a custom floating strategy whose initialState or place uses that child's measured extent. Call the documented imperative floatNode with at and container. Its projection omits the host measurement and supplies that incomplete seed to containerStateFor, so the strategy can choose a different position than its mounted layout. The internal naturalSizeOf callback is supplied by the drag path, and containerStateFor already reads mounted measurements when no seed is passed.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: explicit projection bypasses the mounted measurement fallback
- confidence: sure

## Updating the destination bar during transit leaves the tear at the old offset
- where: src/tear.ts:331 (floatNode)
- scenario: Tear a tab into a paged desktop whose bar is 20 px tall. A transit-releasing observer changes the top bar to 40 px via updateContainerConfig without writing strategy state. The precomputed page float patch subtracts 20 px from the pointer, and the new layout adds 40 px. The window lands 20 px below the intended top-left corner because the commit only replans on a state change.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: late placement validation checks state identity alone
- confidence: sure

## Wrapping under a flow parent applies an inactive float strategy
- where: src/tear.ts:126 (floatContext)
- scenario: Mount a desktop-backed container in flow mode with existing child x and y values, then call stackNodes on two of its children. Flow mode bypasses desktop layout, but floatContext still supplies the desktop hook and the wrap strips x and y from the panes moved inside the group. The same wrap with the flow container unmounted and no saved float context preserves those values.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: line
- cause: float context ignores flow rendering
- confidence: sure

## Destroying the source host leaves incoming previews using its old measurement
- where: src/tear.ts:103 (registerFloatHost)
- scenario: Set a headless source ContainerHost's natural size for a content-sized child and open a preview for that child in a second host. Destroy the source host while keeping the nodes and preview. The source clears its natural map and unregisters, but the destination receives no invalidation, so its cached preview keeps the destroyed host's dimensions until another input changes.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts
- size: function
- cause: host removal does not notify measurement dependents
- confidence: sure

## A null strategy reset is treated as the old wrapper slot state
- where: src/tear.ts:683 (prepareFloatWrap)
- scenario: In a custom float strategy using null for cleared slots, reset the parent's state to null in a wrapper-registration listener. The wrapper slot callback substitutes the earlier seed for null, transfers the old position, and writes the replacement state over the reset. The initial state reader preserves an explicitly stored null.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: line
- cause: nullish fallback conflates stored null and absent state
- confidence: sure

## The direct affordance helper can commit only half a paired resize
- where: src/test-utils/dispatch-strategy-affordance.ts:17 (dispatchStrategyAffordance)
- scenario: Dispatch the paired size patches used by the helper's own seam test with both panes initially unlocked. A synchronous placementChanged listener locks the right pane after the left write. Both patches pass the initial checks, then the second patch throws and the left pane stays resized. ContainerHost freezes the authorized resize decisions before beginning its writes.
- evidence: read
- severity: low
- fix: src/test-utils/dispatch-strategy-affordance.ts
- size: function
- cause: each write rechecks locks after prevalidation
- confidence: sure

## Overlapping test captures can consume another test's trace lines
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two concurrent Vitest tests start captureTrace('store') before awaiting their store operations. When the first resumes while the second capture is live, the first test's logs go into the second test's buffer and are absent from its own. The latest-capture rule works for nested captures in one test but the shared stack gives unrelated tests the same nesting.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: design
- cause: process-wide sink stack has no test scope
- confidence: sure

## The packing contract demands skip-ahead even when rearranges is disabled
- where: src/test-utils/pack-contract.ts:264 (describePackContract)
- scenario: Run the suite with bounded true, scales false and rearranges false for a fixed-size streaming packer that stops placing at the first box that cannot fit. The bounded oversized-box fixture starts with a 120 px tall box in a 100 px bin, then requires that the third box be placed anyway. This rejects the stream behavior that the option documents, and the earlier bounded ordering test itself expects a placed prefix.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: function
- cause: oversized-box fixture assumes a capability its option disables
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 9 findings, files read: 5 -->
