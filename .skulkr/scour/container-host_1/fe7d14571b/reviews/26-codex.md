## Split previews report absolute edges as excess scroll extent
- where: src/container-host/outcome-preview.ts:367 (previewLayout)
- scenario: In a 500px-wide strip, preview a split that puts a flattened pane's right edge at x=520. The host reports 520px of right overflow, so React sizes the scroll box to 1020px. It should report 20px. The same branch can report a full viewport of excess on the unaffected axis.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: mixed viewport-relative overflow and absolute pane edges
- confidence: sure

## Split previews underestimate overflow reported by the new wrapper's strategy
- where: src/container-host/outcome-preview.ts:289 (previewLayout)
- scenario: A new horizontal strip wrapper at x=300 is 200px wide and has 10px of padding. Its minimum-sized panes reach x=530 and its trailing padding takes the scroll extent to x=540, so the strip reports 40px of right overflow. The inner-overflow merge considers x=340 and the pane merge only gets to x=530. Even after converting the outer result to excess pixels, the preview would lose the trailing padding.
- evidence: read
- severity: low
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: missing wrapper dimensions when translating inner overflow
- confidence: sure

## Hand-set grid previews ignore changes to the flowed insertion target
- where: src/container-host/inputs.ts:107 (sameHandDrop)
- scenario: Feed the result of a compact grid's cellAt to setPreview at the current cursor. After the host changes the items under that cell, feed cellAt's new result at the same cursor, with the same row and column and a different flowBefore. The preview keeps the old order because it keeps the first request. Grid produces flowBefore for occupied flowed cells and planDrop uses it to choose the insertion index.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: line
- cause: omitted flowBefore in preview equality
- confidence: sure

## Drag updates leave a filtered preview survivor at its old collapse extent
- where: src/container-host/inputs.ts:156 (collapseKey)
- scenario: A strip host includes an auto-unsplitting group's ID and excludes its nested empty utility container's ID. Dragging one child out within the same strip dissolves the group in the preview. The preview lays out the empty survivor under the group's ID and applies the survivor's drag-sensitive collapse policy. Change the drag input with setDrag while keeping the preview request. The key filters out the survivor by its own ID, so its changed extent does not invalidate the layout. The preview should resize the group's displayed slot.
- evidence: read
- severity: low
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: collapse comparison bypasses the preview child filter
- confidence: sure

## Max-content measurements go stale when a slot is renamed
- where: src/container-host/dom.ts:261 (observeNatural)
- scenario: In a web component, reassign a fixed-box measurement element to a differently styled slot by renaming the slots, leaving the light DOM and its slot attribute alone. A different inherited font changes the content's unwrapped width while its observed content box stays fixed. The host keeps the old width because the ancestor observer ignores name and never listens for slotchange. It should refresh the measured width and composed ancestry after reassignment.
- evidence: read
- severity: low
- fix: src/container-host/dom.ts
- size: function
- cause: slot reassignment is absent from ancestry invalidation
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 5 findings, files read: 6 -->
