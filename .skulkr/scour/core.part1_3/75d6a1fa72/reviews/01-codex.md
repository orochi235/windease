## The drop acceptance path walks entire nested subtrees
- where: src/layout-node-adapter.ts:284 (derivedLimits)
- scenario: Drag a pane over a capacity-limited strip whose only existing child is a nested split workspace with many panes. Building the prospective items for the strip's canAccept walks every descendant to compute derived limits, and can walk them again to propagate resize locks. Growing the nested workspace increases work on pointermove even when the target still receives only two items. The hot path needs work bounded by the prospective item count.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: recursive layout projection on the acceptance path
- confidence: sure

## Nested limits receive no content measurements
- where: src/layout-node-adapter.ts:285 (derivedLimits)
- scenario: Mount a nested custom strip strategy whose limits hook uses the measured width of a content-sized toolbar as its minimum. Have the inner host measure the toolbar at 180px. The inner layout gets item.natural.w = 180, but the outer strip's limits query constructs that same item without natural, even though the inner host has the measurement. An outer seam can then shrink the nested toolbar below the floor its strategy would report with the current measurement.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: limits projection drops nested measurements
- confidence: sure

## Nested zoom lock checks use the outer host's drag
- where: src/layout-node-adapter.ts:339 (hasLockedStripDescendant)
- scenario: In a headless app, lay out an inner strip with zoom set to an empty child and a sibling with lock.resize. Use a collapse policy that leaves the empty child open when its layout receives a drag and collapses it otherwise. Pass the drag only to the outer layout, leaving the inner strip's last draw unzoomed with the locked sibling visible. The outer lock check consults collapse using its own drag, treats the empty child as zoomed, and allows a seam to resize the nested strip. It should protect the sibling the inner strip actually draws.
- evidence: read
- severity: medium
- size: function
- cause: collapse queried with the outer layout context
- confidence: sure

## Mounting a filtered nested host leaves cached ancestor limits stale
- where: src/layout-node-adapter.ts:281 (derivedLimits)
- scenario: Lay out an outer strip containing a nested strip with two visible panes, one with a large minimum width. Then attach a host to the nested strip with includeChild excluding that pane. The nested host leaves the pane out, but the outer host keeps the cached floor it computed before the filter existed. With no collapse policy, attaching the nested host does not invalidate that layout, so the outer seam still stops at the excluded pane's minimum until another change invalidates it.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts, src/focus/strategy-visibility.ts
- size: design
- cause: nested host inputs omitted from layout invalidation
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 4 findings, files read: 8 -->
