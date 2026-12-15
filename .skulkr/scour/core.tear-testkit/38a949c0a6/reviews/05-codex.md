## Floating between different strategies leaves the source's placement keys behind
- where: src/tear.ts:166 (floatNode)
- scenario: Float a tab under desktop at (40, 50), transfer it to a floating container with desktop supplied as `from`, then dock it into a stack with floating supplied as `from`. The tab still carries desktop's x/y, and an ordinary subsequent move into a desktop uses that stale position. Transferring should clear the source's float keys that the destination did not replace.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transfer cleans source state only
- confidence: sure

## Docking can overwrite a size the host set while the tab was floating
- where: src/tear.ts:216 (dockNode)
- scenario: Start with placement size 120×80, float with an explicit tear size, then resize the floating desktop window to 450×300 using its resize affordance, which writes placement size. Docking silently replaces 450×300 with 120×80. The newer size should survive, just as a newer preferred size does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional restoration of saved placement size
- confidence: sure

## Docking can call a throwing release hook after committing the move
- where: src/tear.ts:237 (dockNode)
- scenario: A custom float strategy's release can handle its current source state, but a synchronous move handler or mounted strategy host changes the source state while the move is emitted. Docking invokes release again against that new state inside the transaction. If the hook throws on the new state, the tab has already moved and its placement has been cleared. The release should be coordinated so a hook failure cannot leave a partial dock.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: fallible release recomputed after mutation
- confidence: sure

## Trace capture can turn a diagnostic call into an exception
- where: src/test-utils/capture-trace.ts:28 (captureLog)
- scenario: A test enables a category and traces structured data containing a BigInt, such as a bigint timestamp. Ordinary trace passes the payload to console.log, but capture throws during JSON serialization and aborts the code being tested. Capture should render the payload without changing control flow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded JSON serialization of an unknown payload
- confidence: sure

## Float transfer overwrites source state updated by its mounted host
- where: src/tear.ts:185 (floatNode)
- scenario: Mount floating around an inner strategy that updates its state in `depart`, as supported by the wrapper forwarding contract. Transfer a floating child to a second container. The source host runs `depart` during `moveNode` and updates inner state, then `floatNode` writes the state computed before the move, discarding the inner update.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: stale source state written after synchronous departure
- confidence: sure

## Docking leaves the saved position behind in a locked headless source
- where: src/tear.ts:87 (sourceRelease)
- scenario: Float a tab in a headless floating container, lock the parent's arrange axis while leaving dragOut unlocked, then dock the tab. The move and placement cleanup succeed but the old parent's position table still retains the tab. A mounted floating host clears that same entry via forced structural departure. Repeating headless docks with fresh IDs can grow the table indefinitely.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: imperative departure cleanup gated differently from mounted departure
- confidence: sure

## An explicit null state is replaced by the strategy seed
- where: src/tear.ts:23 (containerStateFor)
- scenario: A custom strategy uses an object seed and returns null from a command to represent an explicit cleared state. `setContainerState` stores null, but the next host layout or float hook sees a fresh seed. The Store API specifies undefined as the signal to initialize, so null should reach the strategy unchanged.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish check conflates persisted null with missing state
- confidence: sure

## Nested advances bypass the zero-time timer guard
- where: src/test-utils/fake-clock.ts:48 (FakeClock.advance)
- scenario: A timer callback schedules another copy of itself at delay 0 and calls `advance(0)` to flush due work. Each nested advance starts its own fire count, so this fails with a call-stack overflow instead of the explicit same-time runaway error. Nested advances are exercised by the fake clock's own tests.
- evidence: read
- severity: low
- fix:
- size: function
- cause: same-time timer count scoped to each recursive call
- confidence: sure

## The scaled wide-item test accepts shrinking the item too far or dropping its neighbors
- where: src/test-utils/pack-contract.ts:98 (describePackContract)
- scenario: A scaled packer reports a 200×16 rect for the 500×40 item in a width-400 container and drops both adjacent items. Every assertion in the wide-item case passes: the aspect is preserved, the rect fits, no width overflow is reported, and checking pairwise spacing on one rect is vacuous. The case should require the promised width and account for all three items.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing exact-width and item-coverage assertions
- confidence: sure

## Concurrent tests can capture each other's traces
- where: src/test-utils/capture-trace.ts:26 (captureLog)
- scenario: Two Vitest concurrent tests each call captureTrace('store') and await work before it emits a trace. When the first test resumes while the second capture is active, its line goes into the second test's array. Assertions against either test's trace can give the wrong result. Capture should be isolated to the test that requested it, or overlapping concurrent use should fail explicitly.
- evidence: read
- severity: low
- fix:
- size: design
- cause: shared capture stack selects by registration order instead of test context
- confidence: sure

## The rotation contract rejects strategies that rotate only when needed to fit
- where: src/test-utils/pack-contract.ts:275 (describePackContract)
- scenario: A packer implements rotate by trying the upright orientation first and turning a box only if the upright orientation would leave it unplaced or overflow horizontally. All assorted boxes individually fit upright in the scroll container, so this policy can legally pack the whole fixture without rotation. The helper fails it even though the later oversize fixtures exercise both dimensions where rotation is needed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: assertion requires a rotation on a fixture where rotation is optional
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 11 findings, files read: 4 -->
