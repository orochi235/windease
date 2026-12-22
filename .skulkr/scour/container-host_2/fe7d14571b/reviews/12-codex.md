## Activity-driven child filters keep a stale layout
- where: src/container-host/wire.ts:210 (wire)
- scenario: Create an unthrottled host with `includeChild: child => child.activity?.showInLayout === true`, then cache a layout that includes a visible pane and call `store.patchActivity(pane, { showInLayout: false })`. The activity event does not invalidate for a direct child, and the subscriber compares the children's container references, which stay the same. The pane remains in layout until another change invalidates it.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: line
- cause: activity events check the changed child's parent against the direct-child set
- confidence: sure

## Reordering a capacity-limited nested strip can leave its outer resize handle stale
- where: src/container-host/wire.ts:224 (wire)
- scenario: Place a nested strip with `maxItems: 1` beside another pane in an outer strip. Give the nested strip two visible unpinned children, with the unlocked child first and a resize-locked child second. Cache the outer layout and reorder the locked child first. The resize dependency now includes the newly drawn locked child, but the outer host ignores the nested reorder without an includeChild filter. Its old resize handle stays visible even though dispatch recomputes the row and refuses it.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: line
- cause: reorder invalidation omits nested strip resize dependencies
- confidence: sure

## A departing pane can leave its final measured size in the old host
- where: src/container-host/wire.ts:86 (removeBinding)
- scenario: Move a measured pane between hosts while throttling keeps it published under the old parent. Resize its content before the move publishes, so the old ResizeObserver reports a new size through the same binding. Publication releases the observer, but cleanup compares against the size captured at the truth move and keeps the newer size in the old host. The observer's returned teardown now has no matching release to clear it. A long-lived host accumulates these measurements and can reuse an obsolete one if the pane returns.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: measurement identity is used to distinguish ownership changes from size updates
- confidence: sure

## The visible rectangle documents a zero origin for panned views
- where: src/container-host/types.ts:57 (ContainerLayout)
- scenario: A headless host calls `setView({ x: 40, y: 0, scale: 2 })` without calling `setScroll`. The documented zero origin suggests a pane at layout x=0 draws at screen x=0 using the formula below it. The actual `visible.x` is −20, and the pane draws at screen x=40. The origin depends on both the view and the scroll offset.
- evidence: read
- severity: low
- fix: src/container-host/types.ts
- size: line
- cause: the zero-origin claim omits the view translation
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
