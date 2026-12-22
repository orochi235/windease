## Child activity changes leave activity-based layout filters stale
- where: src/container-host/wire.ts:210 (wire)
- scenario: Create a host with includeChild checking child.activity.archived, lay out a visible pane, then call store.setActivity on that pane to archive it. The activity event checks whether the pane's parent is a child of the host, so a direct child misses the check. The subscription's filter inputs compare only child container references, which remain unchanged. The cached layout keeps drawing the archived pane until another change invalidates it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: activity invalidation checks the parent instead of also checking the changed child
- confidence: sure

## Controlled placement reports a change when only nested key order changes
- where: src/container-host/placement.ts:36 (placementEqual)
- scenario: A custom resize strategy returns size as { w: 240, h: 160 } for a pane already at the endpoint, with the same dimensions persisted as { h: 160, w: 240 }. The value comparison treats the two bags as different and applyPlacements delivers a controlled placement callback even though the requested size is already in effect. A host that keeps its own key order receives that callback on every repeated endpoint sample.
- evidence: read
- severity: low
- fix:
- size: function
- cause: JSON string comparison depends on property order
- confidence: sure

## Reordering a capacity-limited nested strip leaves the outer seam stale
- where: src/container-host/wire.ts:224 (wire)
- scenario: Put a nested strip with maxItems: 1 inside an outer strip, and give the nested strip an unlocked first child and a resize-locked second child. Cache the outer layout, then reorder the locked child into the first slot. The outer resize eligibility calculation would now see a drawn locked descendant, but the reorder does not invalidate the outer host without an includeChild filter. The cached seam still offers the old travel while dispatch checks the new limits.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reorder invalidation omits the nested strip resize dependency
- confidence: sure

## Grid cell hit-testing uses an incoming span before it publishes
- where: src/container-host/strategy-calls.ts:242 (cellAt)
- scenario: Use a store with a notifyMs publication window, a source pane in another container, and a grid with an empty cell immediately to the left of an occupied cell. Patch the source span from one column to two and query cellAt for the empty cell before publication. The target geometry uses the published tree but incomingLayoutItem reads the new two-column span from truth, so overlap rejects a cell that fits the source in the displayed snapshot.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts
- size: function
- cause: incoming source and target row read different store views
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
