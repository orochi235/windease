## Floating announces the move before installing the requested size
- where: src/tear.ts:326 (floatNode)
- scenario: Tear a tab with a fixed placement width of 240 and a requested float size of 500×320. A synchronous `node.moved` subscriber that lays out the new desktop sees the fixed size already cleared and the tear-size record already installed, but the old preferred size still in effect. Install the preferred size before the move notification so the subscriber sees the completed arrival.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preferred-size write runs after the move and its synchronous notifications
- confidence: sure

## A float wrapper can throw after registering the wrapper
- where: src/tear.ts:529 (prepareFloatWrap)
- scenario: Use a custom floating strategy whose `replace` validates its state schema. Its initial call accepts the old state. A `node.registered` listener installs new state when the split wrapper is registered. The second `replace` call throws before the panes move, leaving the wrapper registered in the parent. A rejected slot update must leave a coherent tree.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: fallible hook is replayed after structural writes
- confidence: sure

## A claim observer's destination state update is lost when a float lands
- where: src/tear.ts:315 (floatNode)
- scenario: Tear into a floating container and use a `node.transitioned` listener on the pane's move to `claiming` to update the destination's state, for example to save another floating pane's position. The callback installs the entire state computed before the move and overwrites that update even though the destination still uses the same strategy. Preserve the observer's update alongside the arriving position.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: destination state is prepared before synchronous move observers and checked only for strategy ID and node identity
- confidence: sure

## Wrapping a state-only floating pane leaves its old position behind
- where: src/tear.ts:543 (prepareFloatWrap)
- scenario: Use a headless custom float hook with `keys: []`, positions in container state, and `release` to remove a departed position. Float a pane without a size, then use it as the source of a split onto a pane in a different container. The departure is skipped because the pane has neither a placement key nor a size record. Its old position remains in source state and may be reused if the same ID comes back.
- evidence: read
- severity: low
- fix:
- size: function
- cause: departure cleanup requires placement metadata even for state-only hooks
- confidence: sure

## The affordance test helper can commit half of an atomic placement
- where: src/test-utils/dispatch-strategy-affordance.ts:14 (dispatchStrategyAffordance)
- scenario: A fixture strategy proposes size patches for two panes as one atomic operation. The second pane has a resize lock, or a transaction.begin listener adds that lock. The first pane's patch commits, then the second write throws LockedError. Validate the whole batch before allowing the atomic callback to make its first write.
- evidence: read
- severity: low
- fix:
- size: function
- cause: proposals are validated one at a time during writes
- confidence: sure

## Overlapping tests can collect another test's traces
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two async concurrent tests capture the same category. After both captures start, the first resumes from an await and emits a trace while the second capture is still active. The line is attributed to the second test and omitted from the first. Each capture should collect its own test's lines, or concurrent usage should fail explicitly.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: design
- cause: captures from all tests share one process-wide active sink
- confidence: likely

## The bounded contract permits stream packers to skip ahead
- where: src/test-utils/pack-contract.ts:244 (describePackContract)
- scenario: A regression in the bounded justified packer skips an otherwise valid photo that does not fit the remaining height and places a later photo. The bounded assertions accept the original input order within each output list, so they accept a gap in the placed prefix. A stream packer's contract should detect that gap while still allowing sizeless items to be skipped.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounded assertions check partition and order but omit prefix membership for stream packers
- confidence: sure

## A float wrapper discards the new placement returned by a custom hook
- where: src/tear.ts:509 (prepareFloatWrap)
- scenario: Attach a host to a custom strategy that stores positions under child IDs in its state and writes a placement key referencing the corresponding ID. The hook provides `place` and `release`. When wrapping a floated pane, the fallback releases the old state entry and creates the wrapper's entry, but the wrapper inherits the old placement reference. Its layout can no longer find its position. Apply the placement and state from the same hook result.
- evidence: read
- severity: low
- fix: src/store/wrap.ts
- size: design
- cause: fallback slot transfer reads only the state half of the float result
- confidence: sure

## The bounded contract checks coverage against an input the packer can already have shortened
- where: src/test-utils/pack-contract.ts:246 (describePackContract)
- scenario: A bounded scaling packer saves the bare item for `unplaced`, then splices the over-capacity suffix out of the input array and omits its IDs from the result. The coverage assertion reads its expected IDs from the shortened array, so the result passes. Snapshot the IDs before invoking layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: expected IDs are derived after the call being checked
- confidence: sure

## A tear can commit after its destination switches to a tiled strategy
- where: src/tear.ts:326 (floatNode)
- scenario: Tear a tab into a floating container while a synchronous transit listener switches that destination to strip when the tab enters releasing. The move's destination check only requires a live container, so it reparents the tab and writes the old floating strategy's placement and tear size. The late strategy check skips the float state, leaving a tiled pane after a successful float. Recheck the planned strategy after release observers and before committing the move.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: the strategy check runs before the releasing transition and only protects the later state write
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 5 -->
