## Activity changes leave a directly filtered child in the cached layout
- where: src/container-host/wire.ts:210 (wire)
- scenario: Attach a host with includeChild set to child => child.activity?.archived !== true, lay out a visible panel, then call store.patchActivity(panelId, { archived: true }). The activity handler tests whether the panel's parent is itself a child of the host. The subscription backstop compares container references, which stay the same. The panel stays placed until another change invalidates the host.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: filter invalidation checks the parent instead of the changed child
- confidence: sure

## Moving a pane can leave its last measurement in the old host
- where: src/container-host/wire.ts:81 (wire)
- scenario: Move a measured pane out of a throttled host while publication still shows it in the source. Resize its content before the move publishes. The source's observer replaces the size object in that window. When the move publishes, cleanup releases that same observer but keeps the newer size because it differs from the captured object. The observer's eventual unmount cleanup now has no registration and also leaves the size behind. Repeated moves of different panes can accumulate these measurements.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: measurement value identity is used as binding identity
- confidence: sure

## Cell targeting uses the drag source from a different store view than the grid
- where: src/container-host/strategy-calls.ts:242 (cellAt)
- scenario: In a throttled store, drag a two-column panel into a grid configured with drop.fit = 'refuse'. While a span update on the source remains withheld, probing a one-column slot uses the source's truth span and the destination's published geometry. Shrinking the source span to one column in truth makes the probe offer a slot that cannot fit the panel as currently published. Cell targeting should use the same view for both the grid and its incoming item.
- evidence: read
- severity: low
- fix: src/container-host/state.ts
- size: function
- cause: incoming item reads truth while grid geometry reads published
- confidence: sure

## The visible rectangle can have a nonzero origin before any scroll
- where: src/container-host/types.ts:57 (ContainerLayout.visible)
- scenario: A canvas binding calls host.setView({ x: 100, y: 0, scale: 2 }) and never calls setScroll. The host reports visible.x = -50. A binding that follows the documented zero-origin rule and skips reading visible until the first scroll draws panes 100 screen pixels left of their panned positions. The contract should account for pan as well as scroll.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: documentation omits pan from the origin rule
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/preview.bench.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 4 findings, files read: 6 -->
