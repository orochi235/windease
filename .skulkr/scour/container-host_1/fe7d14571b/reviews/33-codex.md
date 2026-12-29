## Opening a nested collapsed pane leaves the outer layout at its old size
- where: src/container-host/inputs.ts:147 (collapseKey)
- scenario: A horizontal strip holds a horizontal strip group with a pane whose minimum width is 50 and a visible empty drop zone. Give the group a preferred width of 50, use `collapse({ to: 0, dragTo: 100 })`, and start dragging an acceptable pane after reading the outer host's layout. The group's derived minimum width increases from 50 to 150, but the outer cache key records only the group's own collapse extent and resize lock. The group is nonempty and unlocked, so the outer host keeps its cached 50-pixel allocation.
- evidence: read
- severity: medium
- size: function
- cause: derived limits omitted from collapse invalidation
- confidence: sure

## Drop previews eagerly compute every strip seam's drag bounds
- where: src/container-host/outcome-preview.ts:479 (handleAsDrawn)
- scenario: Drag across a resizable strip with many panes, with the affordance overlay disabled. Each cursor update copies every surviving seam via object spread, which invokes the enumerable lazy `bounds` getter installed by `withLazyBounds`. Each getter probes both drag directions and searches the row, so preview construction takes at least quadratic work even though the binding never reads a seam's bounds.
- evidence: read
- severity: medium
- size: function
- cause: affordance copy evaluates lazy accessors
- confidence: sure

## A preview exposes seams a host cannot dispatch
- where: src/container-host/outcome-preview.ts:386 (previewLayout)
- scenario: Use the documented hand-set preview to insert a pane from a different parent at the start of a resizable strip. The returned affordances include the seam keyed by the incoming pane's ID. Dispatching that advertised seam fails because `dispatchAffordance` resolves the ID against the real strip, where that pane is still absent. An interactive handle should only be advertised where the dispatch path can resolve it.
- evidence: read
- severity: low
- size: function
- cause: projected handle IDs have no live counterpart
- confidence: sure

## An unplaced incoming pane can mark a grid preview as visible
- where: src/container-host/compute.ts:62 (compute)
- scenario: In a grid configured with `maxItems: 1` and already containing a visible pane, use `setPreview` to append a pane from another parent. The hand-set trial skips admission policy and the store allows the move. The grid withholds the incoming pane and still returns `isPreview: true` for the landed request. The host reports a visible preview without any rectangle for the incoming pane.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: line
- cause: unconditional landed-grid preview verdict
- confidence: sure

## Files read

src/container-host/ancestry.ts
src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 4 findings, files read: 7 -->
