## A layout read with locks suspended can leave forbidden handles cached
- where: src/container-host/compute.ts:31 (permitted)
- scenario: Lock a container's arrange axis, then make the first host.layout() read inside the documented store.withLocksSuspended callback, for example while restoring a changed container. The cached layout includes its gutters because isLocked returns false inside the callback. Once the callback returns, the host keeps publishing those gutters until an unrelated invalidation, while dispatch refuses them.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts
- size: design
- cause: transient lock suspension omitted from the cached layout inputs
- confidence: sure

## A drag-dependent collapse can leave an ancestor's resize handles stale
- where: src/container-host/inputs.ts:129 (collapseKey)
- scenario: An outer strip contains an inner strip with a zoomed empty group and a resize-locked sibling. A collapse policy holds the empty group shut until a compatible drag starts. While shut, the zoom does not hide its locked sibling for the outer strip's resize-lock calculation. When the drag opens the group, zoom excludes the locked sibling, but the outer host's direct child did not change its own collapse extent. The outer strip keeps the old resize affordances even though recomputing would change them.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: invalidation key omits the projected resize locks that depend on collapse
- confidence: sure

## A content-width measurement can miss a checkbox-driven content change
- where: src/container-host/dom.ts:193 (observeNatural)
- scenario: Render a content-width pane with a checkbox and a single-line label whose longer text is revealed by a CSS :checked sibling selector. The measurement wrapper takes its current width from the pane, and the long label overflows on the same line. The native toggle changes checked state without changing a DOM attribute or the wrapper's measured box. The adapter never measures the new unwrapped width, so the pane stays at the old size.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: intrinsic width observation misses native control state changes
- confidence: likely

## A promoted survivor is filtered under the wrong identity during preview
- where: src/container-host/outcome-preview.ts:199 (previewLayout)
- scenario: An outer host's includeChild selects group G by ID. Drag one of G's two panes out into that outer container, causing G to auto-unsplit in the trial. The remaining pane S still has its mounted chrome under G, and drawnAs would use G for S's placement. The filter runs on S first and excludes it, so the preview hides the group the host selected instead of giving it the survivor's rect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the host filter runs before survivor IDs are mapped back to mounted children
- confidence: sure

## A promoted pane loses its offscreen measurement width in the preview
- where: src/container-host/outcome-preview.ts:299 (previewLayout)
- scenario: A vertical strip with overflowMode 'unplaced' previews a drop that dissolves one of its child groups and promotes its remaining content-height pane. If the strip withholds that promoted pane, it returns its wrapping width under the survivor ID. The preview remaps the withheld entry to the group ID but leaves the width under the survivor ID, so the renderer measures the mounted wrapper at a fallback width instead of the width the strategy supplied.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unplacedMeasureWidths bypasses the survivor ID remapping
- confidence: sure

## A split preview can produce a negative tab-band height
- where: src/container-host/outcome-preview.ts:317 (previewLayout)
- scenario: Split a stack's active pane top/bottom. If the stack body is 300 pixels tall and its header band is 24 pixels tall, flattening the new wrapper into two 150-pixel panes gives each a band height of 24 + 150 - 300. The header is a separate 24-pixel rectangle, so the preview should preserve its valid geometry instead of returning a negative extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the body size delta is applied to unrelated rectangle channels
- confidence: sure

## An explicit strategy preview refusal can still rearrange the panes
- where: src/container-host/compute.ts:59 (compute)
- scenario: A custom reorder strategy supports live preview but returns isPreview false for a cursor outside its active region. It lays out the items it received in order. On a same-parent move, the host has already reordered those items in the trial and publishes the reordered placements, even though it clears the preview flag. The original arrangement should remain visible when the strategy refuses the preview.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: a negative preview verdict changes only the marker and never restores live inputs
- confidence: sure

## An engaged preview keeps obsolete landing writes when a measurement changes
- where: src/container-host/outcome-preview.ts:134 (runPreview)
- scenario: Hold the pointer still over a destination whose land hook sizes the incoming pane using a resident's natural width, as in the existing landing-measurement test. When the resident's content grows, setNaturalSize invalidates the host and the next layout receives the new measurement. The supplied trial still contains the old size written by land, because runPreview checks only the store version for that trial. The pane preview stays at the old width until another hover sample, while a release settles the drop with current inputs.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts, src/layout-tree.ts
- size: design
- cause: the outcome passed to the host loses the trial's measured-input validity checks
- confidence: sure

## A layout read during a drop trial can cache a move that is rolled back
- where: src/container-host/host.ts:232 (layout)
- scenario: On an unthrottled store, let a destination's acceptPolicy read its host's layout for the first time and refuse the drop. The accept policy runs after the trial has moved the pane, so the cold layout caches the pane in the destination. The trial undoes the move without notifying host change handlers. Subsequent reads return the cached placement until another change invalidates it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout caches speculative projections across a silent trial rollback
- confidence: sure

## A withheld split wrapper disappears from the host's unplaced list
- where: src/container-host/outcome-preview.ts:299 (previewLayout)
- scenario: Use a hand-set split preview on inactive tab B in a stack whose active tab is A. The trial replaces B with a wrapper and leaves A selected. The stack correctly reports the wrapper as unplaced, but the projection drops that entry outright. A host using unplaced to render an overflow tray loses B's entry even though B's chrome still represents the withheld slot before release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: withheld wrappers are discarded without projecting the mounted pane they replace
- confidence: sure

## Cursor-only updates replay the same configured hand-set split trial
- where: src/container-host/inputs.ts:86 (setPreview)
- scenario: A headless caller sends successive hand-set split previews with the same split options, such as gap: 8, and a new cursor on each move. Each cursor update snapshots the same config into a new object. DropTrials keys split configs by object identity, so each update repeats the structural store trial and its hooks instead of reusing the settled tree and laying out only the new cursor.
- evidence: read
- severity: low
- fix: src/dnd/hand-preview.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: cursor updates replace the opaque split-config cache key
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 11 findings, files read: 6 -->
