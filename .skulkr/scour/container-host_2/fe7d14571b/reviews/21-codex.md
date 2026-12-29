## Grid span resizes are omitted from the host's written set
- where: src/container-host/placement.ts:242 (applyPlacements)
- scenario: Resize a grid tile from one column to two and release before the throttled update publishes. The span patch lands, but the written set stays empty, so AffordanceHandle skips marking the step as a write and misses its pending-paint check at release. The controlled delivery path also omits span-only writes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: resize write bookkeeping excludes span
- confidence: sure

## A fill proposal against a resize lock throws out of affordance dispatch
- where: src/container-host/placement.ts:176 (applyPlacements)
- scenario: A custom strip affordance toggles a child's documented fill placement with a typed placement proposal. If the child gains a resize lock and the affordance did not list that child in affects, the proposal guard misses fill and assertPlacementPatch throws LockedError. Like the equivalent size, share, or span proposal, dispatch should refuse quietly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: host and store disagree about resize keys
- confidence: sure

## A dispatch from a store listener can skip the atomic placement handoff
- where: src/container-host/strategy-calls.ts:406 (dispatchAffordance)
- scenario: Dispatch a desktop title drag with a locked neighbor that needs a cascade hold from a node.metaChanged listener. Register a placement owner in the drag's node.placementChanged observer. Both atomic writes land, but the response's events are queued behind the listener, so the direct handoff searches for the owner before the observer runs. The same drag outside a listener hands the committed placement to the newly registered owner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handoff checks open transaction but bypasses the active delivery queue
- confidence: sure

## A measurement refreshed during a held move survives in the old host
- where: src/container-host/wire.ts:102 (wire)
- scenario: With publication throttled, move a content-sized pane from A to B. While A still draws it, report a new measurement through the documented headless setNaturalSize path, then flush publication. Cleanup compares against the size object captured at the move and keeps the refreshed value in A indefinitely. Repeated moves of different panes can accumulate dead entries, and returning a pane can reuse its stale measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement value identity is treated as binding identity
- confidence: sure

## A nested filter can change the group's size floor without invalidating the outer layout
- where: src/container-host/wire.ts:127 (wire)
- scenario: Put a stack in an outer strip and filter its tabs by focus in a separate branch, as in the cross-branch filter pattern exercised by container-host.test.ts. Give the two tabs different minimum widths. When focus switches, the stack's own filter invalidates its layout, but the outer strip sees no changed container, child, or local filter result. The displayed outer placement keeps the prior minimum width while live seam dispatch recomputes the new minimum.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: design
- cause: ancestor caches do not track nested child admission
- confidence: sure

## A nested custom size limit stays stale after preferred size changes
- where: src/container-host/wire.ts:210 (wire)
- scenario: Use a nested strategy whose typed limits hook returns the largest child's preferred width as its minimum. Update the preferred width with setHints. The nested host sees the change, but the outer strip does not invalidate because preferredSize is absent from the carried-key list. Its cached geometry still reflects the previous floor even after publication, while live affordance dispatch sees the new floor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nested hint invalidation assumes built-in limits inputs
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 6 findings, files read: 6 -->
