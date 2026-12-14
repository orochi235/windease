## Global and sticky regular expressions skip matching trace lines
- where: src/test-utils/capture-trace.ts:55 (captureTrace.matching)
- scenario: Capture two consecutive messages starting with `published` and call `matching(/published/g)`. The first match advances the caller's regex cursor, so the second line is searched from that offset and omitted. Each line should be tested independently and a lookup should leave the caller's regex cursor alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared RegExp.lastIndex
- confidence: sure

## Stopping overlapping trace captures out of order resurrects a stopped capture
- where: src/test-utils/capture-trace.ts:45 (captureTrace.stop)
- scenario: Start a layout capture, then a throttle capture in one test, call the layout capture's stop, then the throttle capture's stop. The first stop removes the second logger and the second stop reinstalls the stopped first logger and its layout trace configuration. Both automatic cleanups now no-op, so subsequent tests inherit the leaked logger and config.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional restoration from overlapping snapshots
- confidence: sure

## Forced docking leaves the saved corner in an arrange-locked source
- where: src/tear.ts:158 (dockNode)
- scenario: Float a tab into a floating container, set that container's arrange lock, then dock the tab via `dockNode` with its source strategy and `{ force: true }`. The move succeeds and the tab's keys are cleared, but the source still retains its `at[tabId]` entry. The release path should honor the same force option as the move and state write.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release guard ignores force
- confidence: sure

## Floating a tab again with a new size loses its pre-float preferred size
- where: src/tear.ts:114 (floatNode)
- scenario: A host floats a tab with preferred size 200×100 at size 300×120, calls the same helper on the tab to reposition and size it at 400×140, then docks it with the floating strategy. The second float saves 300×120 as the prior size and docking restores that temporary size instead of the tab's original 200×100.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacing the original size record on re-float
- confidence: sure

## A desktop tear can ignore the requested tear size
- where: src/tear.ts:118 (floatNode)
- scenario: Tear a tab whose placement still carries a 180px width from a previous split into a desktop, with `tearSize: { w: 320, h: 200 }`. The helper writes 320×200 only to preferredSize and carries the placement bag through the move. Desktop's itemSize reads the stored width first, so the tab renders 180px wide. Measured natural size can likewise override the requested extent in both float strategies.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts, src/layout/floating.ts
- size: design
- cause: tear size stored below existing size inputs in layout precedence
- confidence: sure

## Float can change a tab's hints before rejecting the strategy's placement
- where: src/tear.ts:117 (floatNode)
- scenario: A custom float strategy returns a placement with the supported `size` key. Float a resize-locked tab with an explicit FloatInput.size and no move lock. setHints replaces preferredSize, then patchPlacement throws LockedError on the strategy's size key, leaving the tab in its stack with changed hints. The placement lock must be checked before any write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement validation deferred until after hint write
- confidence: sure

## Dock can move a tab before discovering that its old placement cannot be cleared
- where: src/tear.ts:163 (dockNode)
- scenario: A custom float hook owns the supported `size` placement key. Lock the floated tab's resize axis after it floats, then dock it into an accepting stack. moveNode succeeds before patchPlacement throws LockedError, leaving the tab docked with its floating placement and the source state unreleased. Dock should detect that it cannot clear the placement before moving.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement validation deferred until after move
- confidence: sure

## A custom release hook can throw after docking has already mutated the tree
- where: src/tear.ts:169 (dockNode)
- scenario: A custom strategy's pure release checks that its persisted state has the current strategy schema, and rejects an older snapshot's state. Docking into a stack moves the tab and clears its placement before release throws. The helper should evaluate the release against the source state before the transaction, so a rejected release leaves the tab and source untouched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallible strategy hook called after mutations
- confidence: sure

## Dock never calls a release hook for a source using its initial state
- where: src/tear.ts:157 (dockNode)
- scenario: Register a custom floating strategy whose initialState sets a per-child entry and whose place writes only placement for the new child, so the container has no persisted state. Dock one child away. release is skipped entirely, even if it would return explicit state preserving the other children's entries. The hook should receive the effective strategy state when no state has been persisted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: persisted-state presence used as a release prerequisite
- confidence: sure

## Moving a floating child between floating containers leaves an entry in the old container
- where: src/tear.ts:125 (floatNode)
- scenario: Use the host helper to float a tab into a floating container, then use it again to move that child into a second floating container. The destination adds the entry at the new point, but the previous surviving container still has the child's entry under `state.at`. Repeating this with new tabs accumulates obsolete entries in the old container.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: float applies the destination hook without releasing the source
- confidence: sure

## A nested clock advance can move time backwards
- where: src/test-utils/fake-clock.ts:69 (FakeClock.advance)
- scenario: Schedule a callback at 10ms that calls `clock.advance(100)` to simulate elapsed work. An outer `clock.advance(20)` calls it, observes the inner advance reach 110ms, then sets the clock back to 20ms. Timers may already have fired at times now in the clock's future. Nested advancement needs monotonic behavior or rejection before it processes timers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: outer advance overwrites the nested advance's time
- confidence: sure

## The exact-width contract passes when a packer drops boxes from the row
- where: src/test-utils/pack-contract.ts:125 (describePackContract)
- scenario: A packer treating 100.00000000000001 as outside the 100px boundary drops the sixth box instead of wrapping it. The other five placements still yield the set `{0}` and no overflow, so the float-drift test passes even though the sixth box failed to fit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: row coordinates checked without placement completeness
- confidence: sure

## The sort-none contract does not check that the packer uses input order
- where: src/test-utils/pack-contract.ts:179 (describePackContract)
- scenario: A packer sorts by height for both absent sort and explicit `sort: 'none'`, while honoring the named sort options. This assertion compares the two identically sorted results and passes even though neither lays out in input order. The contract needs an input whose first position differs under sorting and an assertion against that position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: two implementations of the default compared without an independent expected result
- confidence: sure

## The square rotation clause passes when the packer emits an empty channel map
- where: src/test-utils/pack-contract.ts:275 (describePackContract)
- scenario: A packer emits rotation channels for the assorted fixture but emits no channels for a square-only input, or omits channels on some of those squares. Running every over the returned channel values still passes, although the contract requires a zero rotation channel for every placed box under rotate.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing rotation entries excluded from the assertion
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 14 findings, files read: 4 -->
