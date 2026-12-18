## A filtered host drops the visible slot when its group auto-unsplits
- where: src/container-host/outcome-preview.ts:202 (previewLayout)
- scenario: An outer host uses `includeChild: node => node.id === groupId` to draw just one auto-unsplitting group. Drag one of the group's two panes into that outer container. The trial promotes the survivor. The host filter tests the survivor's ID and excludes it before projection can draw it under the still-mounted group's ID. The preview should keep the group's rendered slot and give it the survivor's proposed rectangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: survivor ID projected after filtering
- confidence: sure

## Offscreen measurement widths keep the dissolved child's trial identity
- where: src/container-host/outcome-preview.ts:285 (previewLayout)
- scenario: A drop into an outer strip auto-unsplits an existing group and the strip withholds the promoted survivor as unplaced. The preview remaps `unplaced` to the mounted group's ID but leaves the width reported by the strategy keyed by the survivor. When the renderer looks up the group's offscreen wrapping width, it gets undefined instead of the proposed width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measurement width map omitted from ID remapping
- confidence: sure

## A new split wrapper can disappear from the entire preview when the outer strategy withholds it
- where: src/container-host/outcome-preview.ts:274 (previewLayout)
- scenario: An outer strategy sizes regular panes from an application metadata field and withholds items whose computed size exceeds the viewport. A pane with a small explicit size fits, but its trial split wrapper has no pane metadata and the strategy's larger default puts it in `unplaced`. The wrapper never reaches `place`, so the incomplete-split guard never runs. The unplaced remap then discards the wrapper ID, and the preview loses the mounted pane's slot instead of falling back to the current layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split validation only visits placed wrappers
- confidence: sure

## A flattened structural preview skips the new wrapper's pointer input
- where: src/container-host/outcome-preview.ts:231 (previewLayout)
- scenario: A registry supplies a pointer-aware strategy for the split strategy ID, such as a strip wrapped in Warp with a `swell` pass. The host has a current pointer, but the simulated split group receives only the translated drop cursor. Its placements use the no-pointer geometry. The nested strategy should receive the pointer in its local coordinates, just as it receives the local drop cursor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointer dropped at the wrapper boundary
- confidence: sure

## A structural preview discards the inner strategy's visual channels
- where: src/container-host/outcome-preview.ts:258 (previewLayout)
- scenario: Register a strip wrapped in Warp with the documented `bow` pass as the split strategy and use chrome that reads the `angle` channel. Splitting a pane lays out the new group's children with Warp, but flattening copies only their rectangles and builds the output channels from the outer strategy. The pane stays level until release, when the mounted group publishes its angle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattened children inherit outer channels only
- confidence: sure

## Preview projection can turn a tab band into a negative-height rectangle
- where: src/container-host/outcome-preview.ts:323 (previewLayout)
- scenario: Preview a vertical split of the active tab in a stack with a 20px top band and 100px body. The split's wrapper takes the active body and emits two 50px panes. The outer stack reports a 20px band independently of the body's rect. The projection subtracts 50px from the band's height and can move its origin with the pane, so channel consumers receive an invalid band that should still describe the outer stack's tabs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pane-size deltas applied to unrelated channel rectangles
- confidence: sure

## Drag changes leave collapse geometry stale inside a prospective split
- where: src/container-host/inputs.ts:145 (collapseKey)
- scenario: A host previews splitting an empty container dragged in from another parent. A collapse policy uses `drag` to decide the incoming container's extent, and the caller updates `setDrag` while keeping the preview and cursor fixed. The incoming container is a child of the trial's new wrapper. The cache key scans only the live and trial direct children of the host, so the changed extent never invalidates the preview and it keeps the old split geometry.
- evidence: read
- severity: low
- fix: src/container-host/compute.ts, src/container-host/outcome-preview.ts
- size: function
- cause: collapse cache excludes newly flattened descendants
- confidence: sure

## Moving a measured element to a different styling parent can leave its intrinsic width stale
- where: src/container-host/dom.ts:219 (observeNatural)
- scenario: A headless-framework DOM binding observes a fixed-width content element with `width: 'max-content'`, then moves the same element into another parent with a larger inherited letter spacing. A single line still fits and the rendered content box stays the same size. The element's own subtree is unchanged and its old ancestors are watched only for attributes. The move triggers neither observed mutation nor resize, so the binding keeps the old unwrapped width and misses subsequent class changes on the new parent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: intrinsic measurement captures ancestry at bind time
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 8 findings, files read: 6 -->
