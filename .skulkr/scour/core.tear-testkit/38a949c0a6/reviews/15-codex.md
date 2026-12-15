## Floating overwrites destination state updated by a transit listener
- where: src/tear.ts:322 (floatNode)
- scenario: A destination floating container already holds another window. A node.transitioned listener updates that window's position through setContainerState while the incoming tab is releasing → floatNode then installs the state it computed before the move, discarding the other window's new position. The incoming position should be merged with the live destination state.
- evidence: read
- severity: medium
- size: design
- cause: destination state checked for strategy identity but not for concurrent edits
- confidence: sure

## A float hook can leave a partially registered wrapper when it throws
- where: src/tear.ts:529 (prepareFloatWrap)
- scenario: A custom float.replace returns a slot for the initial state. A node.registered listener updates the parent's strategy state when stackNodes registers the new group, and replace throws on that updated state → replaceSlot calls the hook a second time without a guard after the wrapper has been registered and reordered. The transaction throws with the wrapper still in the parent's order and the original panes still outside it.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: post-registration hook reevaluation can throw
- confidence: sure

## Same-parent docking clears the position of a child that stays floating
- where: src/tear.ts:637 (prepareDock)
- scenario: Call dockNode(store, child, desktopId, { at: 0, from: desktop }) on an already positioned child of desktopId → moveNode takes its supported same-parent reorder path, but the dock metadata callback clears x and y and can restore the pre-float size even though the child never left the desktop. The operation should reject the invalid dock or preserve the slot on the reorder.
- evidence: read
- severity: low
- size: function
- cause: metadata cleanup ignores whether the parent changes
- confidence: sure

## Repeated host cleanup can unregister a newer host
- where: src/tear.ts:91 (registerFloatHost)
- scenario: Register a host for a parent, call its cleanup, register a replacement, and call the first cleanup again during overlapping teardown → the old empty set deletes the replacement's parent entry. Later wraps and land operations lose the replacement host's strategy and measurements.
- evidence: read
- severity: low
- size: line
- cause: cleanup deletes by parent ID without checking set ownership
- confidence: sure

## The affordance test helper can commit half of a paired resize
- where: src/test-utils/dispatch-strategy-affordance.ts:15 (dispatchStrategyAffordance)
- scenario: Drive a paired strip seam against two fixture panes with the second pane locked for resize. The first proposed size is written before patchPlacement rejects the second → the first pane stays resized even on the transaction path. The production host checks the batch before writing any of it.
- evidence: read
- severity: low
- size: function
- cause: proposal validation interleaved with writes
- confidence: sure

## Concurrent trace captures receive each other's diagnostics
- where: src/test-utils/capture-trace.ts:36 (refreshCapture)
- scenario: Two it.concurrent tests capture the store category and wait on independent async work. Once both captures are installed, a trace from the first test goes into the second capture because the latest global capture owns the sink → assertions in either test can see missing or foreign lines. The helper needs test-scoped capture or an explicit serial-only contract.
- evidence: read
- severity: low
- size: design
- cause: process-global capture stack used as test-local state
- confidence: sure

## The fake clock rejects a finite batch of timers queued by a callback
- where: src/test-utils/fake-clock.ts:84 (FakeClock.advance)
- scenario: A fixture timer schedules 10,001 independent zero-delay completion callbacks while advance is running → the last callback is left pending and advance throws its runaway diagnostic, although none of the completions schedules another timer. The same finite batch completes when queued before advance.
- evidence: read
- severity: low
- size: design
- cause: runaway budget counts total new timers rather than recursive scheduling
- confidence: sure

## The pack contract can pass through shared mutable layout results
- where: src/test-utils/pack-contract.ts:451 (describePackContract)
- scenario: A packer reuses one result and updates its placements in place. Its handling of ['height'] differs from 'height', but the test's saved height result is the same object rewritten by the next call → the equality assertion compares the latest result to itself and misses the regression. The expected result needs a snapshot and any promised placement order needs an explicit key comparison.
- evidence: read
- severity: low
- size: function
- cause: multiple layout calls share an uncloned expected result
- confidence: sure

## An outbound float release loses its method receiver
- where: src/tear.ts:172 (prepareRelease)
- scenario: A custom FloatHook implements release as a method that uses this.keys to remove the departing child's coordinates. Calling dockNode or transferring with FloatInput.from invokes the extracted release function without its receiver → the move throws before docking. The same object works for place and replace, which are called as methods.
- evidence: read
- severity: low
- size: line
- cause: detached release method
- confidence: sure

## A strategy swap during the move leaves an old strategy's placement on the incoming pane
- where: src/tear.ts:313 (floatNode)
- scenario: During a tab's releasing transition, a listener switches the destination from floating to strip. The store still admits the move because the destination remains a container → floatNode's state callback notices the strategy change and skips the old coordinates, but the precomputed arrivalPlacement still writes floating: true and the float size record and can clear the pane's fixed size. The move should recheck the destination strategy before committing the placement.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: arrival patch and strategy state have different validity checks
- confidence: sure

## Wrapping a sized tear lets content measurement replace its floating size
- where: src/tear.ts:554 (prepareFloatWrap)
- scenario: Tear a content-sized pane into a floating container at 500×320, then stack another pane onto it. The wrapper receives the 500×320 preferred hint and inherits content sizing, but the wrapper's placement loses the tear size record → once the host measures the wrapper at 250×140, the floating strategy reads that measurement and shrinks the slot. The same measurement would have been overridden by the explicit tear size on the original pane.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: wrapper preserves the preferred size but discards its precedence
- confidence: sure

## Docking can overwrite a new fixed size written during transit
- where: src/tear.ts:677 (prepareDock)
- scenario: A sized tear saved a former placement.size of 240×160. While the child is releasing for a dock, a node.transitioned listener writes a new size of 320×200. Docking applies the precomputed cleanup patch and restores 240×160 → the new size is lost even though dockPlacementFor deliberately preserves sizes written after the tear.
- evidence: read
- severity: medium
- size: function
- cause: dock cleanup is planned before transit and applied without checking live placement
- confidence: sure

## Float wrapping drops the placement returned by the fallback hook
- where: src/tear.ts:509 (prepareFloatWrap)
- scenario: A custom floating strategy stores positions in state and writes a placement slot ID that indexes them. Its place puts the new child ID in the placement and state, it implements release, and it omits the optional replace hook. Wrapping one of its panes with a measured host → the fallback installs state indexed by the wrapper ID, but the wrapper keeps the pane's old placement slot ID and can no longer resolve the position.
- evidence: read
- severity: low
- fix: src/store/wrap.ts
- size: design
- cause: fallback consumes only the state half of float.place
- confidence: sure

## The move event exposes a sized tear before its size is applied
- where: src/tear.ts:334 (floatNode)
- scenario: A headless host listens to node.moved and computes the arriving desktop window's geometry synchronously. A tab with a 180×120 preferred size tears out at 500×320 → the move event already exposes its new parent, coordinates, and size record, but the old preferred size still prevents that record from taking effect. The geometry read sees 180×120 or the measured size until floatNode returns from moveNode and writes the new hint.
- evidence: read
- severity: medium
- size: function
- cause: preferred-size update runs after the arrival event
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 14 findings, files read: 5 -->
