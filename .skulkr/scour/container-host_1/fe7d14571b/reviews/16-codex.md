## Split preview collapse invalidation skips panes inside a new wrapper
- where: src/container-host/inputs.ts:129 (collapseKey)
- scenario: Preview a split onto an empty group under a collapse policy that holds empty groups at 24 pixels only in vertical strips and opens them to 80 during a permitted drag. The existing horizontal parent yields no collapse answer, and the trial's direct child is the nonempty vertical wrapper. Changing the drag's permission changes the answer for the empty group inside that wrapper, but both key projections stay the same and the preview keeps its previous geometry.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: collapse key omits recursively laid-out preview panes
- confidence: sure

## A split preview erases the target when the outer strategy withholds its wrapper
- where: src/container-host/outcome-preview.ts:275 (previewLayout)
- scenario: In a 100px horizontal strip using overflowMode 'unplaced' and defaultItemSize 50, put a 76px fixed pane before an empty group collapsed to 24px. Set a hand preview for splitting an incoming pane onto that group. The new wrapper is nonempty and requests 50px, so the outer strip reports it unplaced. The split guard never sees the wrapper because it only visits placements. The host returns a layout with the original target gone and isPreview false, where an incomplete split preview should fall back to the base layout.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: split completeness checked only after wrapper placement
- confidence: sure

## Preview measurement widths keep the ID of a promoted child
- where: src/container-host/outcome-preview.ts:292 (previewLayout)
- scenario: Preview moving one pane from an auto-unsplitting group into its grandparent. If the promoted survivor is withheld by the grandparent strip's capacity and has content-sized height, the preview translates the unplaced ID to the old group but leaves the strategy's wrapping width under the survivor ID. The binding looks up the group ID and uses its fallback width, so its withheld content can be measured at a different width than the strategy requested.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: measurement width map bypasses drawn-ID projection
- confidence: sure

## Unwrapped width measurements can still be floored by the assigned pane width
- where: src/container-host/dom.ts:33 (maxContentWidth)
- scenario: Use the documented headless DOM binding with a block measurement element whose stylesheet sets min-width: 100% so it fills the pane when its text is short. Under a 300px pane with an 80px label, the temporary max-content width still resolves to 300px because the minimum is left in effect. The width reported as the label's unwrapped content extent therefore depends on the width the host previously assigned, and the pane cannot shrink to the label.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: intrinsic probe removes maximums but retains minimums
- confidence: sure

## Split preview overflow excludes the new wrapper's panes
- where: src/container-host/outcome-preview.ts:285 (previewLayout)
- scenario: Preview a vertical split in a slot 100px high with two panes whose minimum heights are 80px and a split configured with overflowMode 'scroll'. The inner strip reports 60px of vertical overflow and the preview translates both pane rects into the outer host, but it copies only the outer layout's overflow. A binding using the reported extent gets no scroll room for the part of the preview drawn beyond the viewport.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: flattened placements retain only outer overflow
- confidence: sure

## A supplied drop outcome remains usable after its measured inputs change
- where: src/container-host/outcome-preview.ts:134 (runPreview)
- scenario: A headless drag binding supplies the engine's current preview outcome to a host with a strategy whose land hook chooses the landing state from the viewport width. Resize the host across the hook's width threshold while holding the pointer still. setViewport invalidates the layout, but runPreview uses the supplied outcome again because the store version did not change. The new viewport and stale landing state are laid out together, even though release now runs the hook with the new width.
- evidence: read
- severity: medium
- fix: src/layout-tree.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: design
- cause: supplied outcomes are checked only against store version
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 6 findings, files read: 6 -->
