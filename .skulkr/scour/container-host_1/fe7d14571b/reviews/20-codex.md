## A resize publishes a newly projected pointer against the old viewport
- where: src/container-host/dom.ts:88 (observe)
- scenario: A host observes a viewport and a pointer. The viewport's ResizeObserver fires after a resize moves the element under a stationary pointer. Reprojecting the pointer synchronously notifies subscribers before the callback sets the viewport. A subscriber that reads layout sees the new pointer paired with the previous viewport and can render or publish geometry from the wrong pair. Both inputs from the observation should be available together.
- evidence: read
- severity: low
- fix: src/container-host/inputs.ts
- size: function
- cause: pointer and viewport invalidate independently within one resize sample
- confidence: sure

## A hidden unsplit survivor's measurement width stays keyed to the wrong element
- where: src/container-host/outcome-preview.ts:283 (previewLayout)
- scenario: Drag a pane out of an auto-unsplitting group into its grandparent strip with a capacity limit. The promoted survivor needs content height and the drop leaves it unplaced. The preview changes the survivor's unplaced ID back to the old group ID, but the strip's measurement-width entry still uses the survivor ID. A renderer looking up the width under the remapped ID gets its fallback instead of the strip's width, so wrapped content can be measured at the wrong width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measurement widths omitted from preview ID remapping
- confidence: sure

## Split previews keep stale collapse extents for panes inside the new wrapper
- where: src/container-host/inputs.ts:129 (collapseKey)
- scenario: Preview a split onto an empty container. Use a collapse policy that leaves it open in its current parent but gives it 24 or 48 layout pixels inside the proposed split depending on the drag's accept answer. Change that answer with `setDrag` while holding the cursor and tree fixed. Both layouts fit, but the cached preview keeps its old extent because neither the base nor the outcome's direct items carry the inner pane's changed collapse answer.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/container-host/outcome-preview.ts
- size: design
- cause: invalidation omits collapse answers inside the new wrapper
- confidence: sure

## A split preview can turn a wrapper's header channel into a negative-height rectangle
- where: src/container-host/outcome-preview.ts:317 (previewLayout)
- scenario: A parent strategy supplies a 20px header rectangle channel alongside a 100px-high slot. Split that slot horizontally into two 50px-high rows. Preview projection adds each pane's height minus the full slot height to every rectangle channel. The 20px header becomes -30px high, although the renderer should receive usable channel geometry for the split slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: full-slot extent delta applied to smaller channel rectangles
- confidence: sure

## A supplied drag outcome keeps landing writes based on obsolete measurements
- where: src/container-host/outcome-preview.ts:134 (runPreview)
- scenario: Use a layout strategy whose landing hook sets the incoming pane's width from a resident's natural width, as in the measured-landing test. Hold the pointer still after the host has received the engine's trial. The resident's content changes and setNaturalSize invalidates the host. The host lays out again but keeps the old landing patch from the supplied reader because no store version changed. It should update that patch using the new measurement, as a fresh engine trial does.
- evidence: read
- severity: medium
- fix: src/layout-tree.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: design
- cause: supplied outcomes checked against store version alone
- confidence: sure

## A preview exposes a resize seam whose ID cannot be dispatched

- where: src/container-host/outcome-preview.ts:350 (handleAsDrawn)
- scenario: A strip shows an auto-unsplitting group followed by another pane. Preview dragging one member from the group into the strip, leaving a survivor in the old group's slot. The projected seam is still rendered for the old group because its childId is remapped, but the seam ID is built from the survivor. A keyboard resize on that seam during the preview is refused because live dispatch can only find the seam ID built from the group. A preview handle needs a live dispatch identity, or should be suppressed until it has one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projected owners retain trial-only affordance identity
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 6 findings, files read: 6 -->
