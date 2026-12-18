## Scroll and pointer observers publish mismatched geometry during the same scroll event
- where: src/container-host/dom.ts:248 (observeScroll)
- scenario: Bind observeScroll to an ancestor scroller and observePointer to a pointer-sensitive Warp layout inside it. When the scroller moves under a stationary pointer, the document capture listener reprojects the pointer before the scroller's own listener updates the scroll offset. A synchronous host subscriber reads new placements with the old scroll, so it can draw sticky panes in the wrong position until the second notification. Both inputs should describe the same geometry.
- evidence: read
- severity: low
- fix: src/container-host/inputs.ts, src/container-host/state.ts
- size: function
- cause: independent publication from capture and target scroll listeners
- confidence: sure

## A split preview can cache a stale collapse extent for a pane inside the new group
- where: src/container-host/inputs.ts:145 (collapseKey)
- scenario: Set a hand split preview for an empty container coming from another parent. Use a collapse policy that gives that container extent 24 while a drag is present and 0 after it clears. Read the preview, then call setDrag(null) with the preview still installed. Neither the published host's direct children nor the outcome's direct children contain the incoming pane. The key stays equal, so the cached preview retains 24 until another input invalidates it. The nested pane should follow the new collapse answer immediately.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: design
- cause: collapse invalidation skips the children of preview-only wrappers
- confidence: sure

## A new stack's withheld tab can stay visible during the drop preview
- where: src/container-host/outcome-preview.ts:257 (previewLayout)
- scenario: Preview a stack drop onto a declarative Panel using stack config show: 'dropped'. The source is the new stack's active tab, so the inner layout places it and reports the destination panel in unplaced. The preview copies the inner placements but discards the inner unplaced list. The destination panel gets neither a placement nor a withheld state, so PresetShell can draw its unpositioned fallback over the preview. It should be withheld for the duration of the preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inner unplaced IDs discarded during flattening
- confidence: sure

## A split preview can drop both panes when the outer strategy withholds the wrapper
- where: src/container-host/outcome-preview.ts:274 (previewLayout)
- scenario: Set a hand split preview onto a lifecycle-visible pane whose explicit cell is beyond a capped grid's row count. The structural trial can create the split and transfer the cell to the wrapper, but the grid puts that wrapper in unplaced. The code visits only placed wrappers when setting showsSplit and then drops the wrapper from unplaced. Neither pane has a rect, yet the host consumes the trial layout. The preview should fall back to the current layout when it cannot show the split.
- evidence: read
- severity: low
- fix:
- size: function
- cause: split validation only visits positioned wrappers
- confidence: sure

## A promoted pane's measurement width is left under an ID the preview does not draw
- where: src/container-host/outcome-preview.ts:291 (previewLayout)
- scenario: Set a hand preview inserting a strip group's child before that group in its grandparent, a strip with maxItems: 1. With autoUnsplit on, the remaining content-height pane takes the group's slot and becomes unplaced behind the insertion. The preview maps the survivor's unplaced ID to the dissolved group's ID but leaves unplacedMeasureWidths keyed by the survivor. A host measuring the withheld slot by its displayed ID misses the supplied width, which can change the measured height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measurement width map omitted from ID projection
- confidence: sure

## Projecting a split can give the outer stack's tab band a negative height
- where: src/container-host/outcome-preview.ts:317 (previewLayout)
- scenario: Preview a vertical split of the active tab in a stack with a 20px header and a 180px body. The new split occupies the 180px body and lays out two 90px panes. The preview copies the stack's band channels onto the panes and computes bandH as 20 + 90 - 180, or -70px. The tab band describes the stack's header, which stays 20px high while the split subdivides its body.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot size deltas applied to unrelated channel rectangles
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts
<!-- done: 6 findings, files read: 6 -->
