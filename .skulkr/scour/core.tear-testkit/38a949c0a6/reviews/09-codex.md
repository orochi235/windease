## Concurrent tests capture each other's trace lines
- where: src/test-utils/capture-trace.ts:42 (refreshCapture)
- scenario: Two overlapping Vitest concurrent tests each capture store traces and wait for async work. When the first resumes and emits a store trace, the global sink writes it to the second test's capture. The first test misses its trace and the second receives a foreign one. Automatic cleanup on test completion cannot prevent the overlap.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: process-wide ownership of test captures
- confidence: sure

## Floating can throw after writing the pane size or destination state
- where: src/tear.ts:189 (floatNode)
- scenario: Tear a pane with a supplied size into a floating parent. A node.hintsChanged listener applies the parent's arrange lock, or a container.stateChanged listener applies its accept lock. Both events run synchronously before moveNode. The subsequent guarded write or move throws, leaving the pane in the stack with the new preferredSize and, in the second case, a destination position for a non-child.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/patches.ts, src/store/container.ts
- size: design
- cause: guard-sensitive writes occur after synchronous notifications
- confidence: sure

## A dock can call a throwing release hook after the child has moved
- where: src/tear.ts:108 (prepareRelease)
- scenario: Use a custom float release hook that removes a child from a position map and throws on incompatible state, as the tear tests already exercise. A node.moved listener replaces the source state with a different state shape. The preflight succeeds on the original state, then the second release call throws on the replacement after moveNode has changed both orders and applied dock metadata. The error can no longer leave the original dock position intact.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fallible release hook is retried after commit
- confidence: sure

## Release skips a position added during the departure
- where: src/tear.ts:92 (prepareRelease)
- scenario: Move a child from a floating container with a persisted at map that lacks the child's id, as can happen when a child arrives through moveNode and the floating layout falls back to its default position. A node.moved listener preserves the latest source arrangement and writes a final at entry for that child. The initial release returned its input unchanged, so no cleanup runs against the new map and the departed child remains in the saved positions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: early return treats a preflight no-op as permanent
- confidence: sure

## Dock cleanup can use the previous strategy on a replacement source strategy
- where: src/tear.ts:388 (prepareDock)
- scenario: Dock from a floating source with a transaction.begin listener that switches that source to another strategy and seeds its state. Changing the parent strategy does not replace the moving child's record, so recheck keeps the old placement cleanup and release plan. The move runs and strips keys owned by the outgoing strategy even if the replacement strategy uses them as transferable child placement. The release closure only detects the strategy mismatch after the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: plan revalidation checks the child but misses its parent's strategy
- confidence: sure

## Float state seeding discards the layout items supplied by the caller
- where: src/tear.ts:212 (floatPlacementFor)
- scenario: A caller passes FloatInput.items containing existing children with their measured natural sizes and uses a custom float strategy whose initialState builds occupied rectangles from those sizes. On an unseeded destination, initialState receives the raw store projection with no natural sizes, while place receives the measured list. Floating uses an empty or incorrectly sized occupancy map even though the caller supplied the measurements.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: state and placement are seeded from different item projections
- confidence: sure

## Docking can erase a newer explicit size owned by a custom float hook
- where: src/tear.ts:289 (dockPlacementFor)
- scenario: Float into a strategy whose float.keys contains size, as in the existing tear tests. Supply an explicit tear size for a child that previously had a fixed size, then resize the floating child through patchPlacement. When it docks, the cleanup schedules size for deletion because the hook lists it. Restoration sees the current size and skips the saved one, so the newer resize is erased. Docking should carry the newer explicit size as it does for desktop and floating.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hook key cleanup ignores explicit size ownership
- confidence: sure

## Packing comparisons can miss output order changes across equivalent options
- where: src/test-utils/pack-contract.ts:247 (describePackContract)
- scenario: A packer returns the same rectangles in a tall bounded bin and in scroll mode, but emits the bounded placements in geometric order when everything fits. The bounded comparison uses Map equality, which ignores insertion order. The separate bounded ordering test uses a short bin with unplaced items, so a regression restricted to the all-placed fast path passes these checks despite changing iteration order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: layout equality omits Map key order
- confidence: sure

## Docking from an arrange-locked floating parent retains departed positions headlessly
- where: src/tear.ts:86 (prepareRelease)
- scenario: In a headless Store, float a pane using floatingStrategy, then set arrange on the floating parent and dock the pane into its stack. The move succeeds because departure is governed by dragOut, but the parent keeps its saved position for the departed pane. With a ContainerHost attached, the strategy's departure path clears the same entry even under arrange lock. Repeating with distinct panes accumulates positions for children the parent no longer holds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mandatory departure cleanup uses the arrange guard
- confidence: sure

## The float plan ignores sibling metadata changed at transaction begin
- where: src/tear.ts:183 (floatNode)
- scenario: In a custom floating strategy, use place's items to avoid existing panes. A transaction.begin listener moves an existing destination pane by patching its placement. That replaces the sibling record alone, so the incoming pane, destination parent, and source parent retain their identities. The float commits the earlier placement computed against the sibling's old rectangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: plan reuse omits a placement input dependency
- confidence: sure

## Files read
src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 4 -->
