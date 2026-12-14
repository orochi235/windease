## Splitting the active tab can switch away from the new group
- where: src/split.ts:568 (replaceActiveTab)
- scenario: In a stack showing A with B next and `fallback: 'next'`, wrap A with `split`. Moving A activates B before the replacement helper runs, so the helper skips the wrapper and the new pane stays out of sight. The wrapper should take A's active slot.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: active tab checked after fallback
- confidence: sure

## Strict split accepts a grid that has no slot for the new pane
- where: src/split.ts:371 (assertSplitFits)
- scenario: Split a visible pane into two grid children with `config: { maxItems: 1 }` and a generous strict viewport. The tiler can only seat one child, but the check uses only its row and column counts. The split commits and the second child is unplaced instead of the split being refused.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: tiling rejections discarded
- confidence: sure

## Strict grid split treats uneven tracks as equal cells
- where: src/split-fit.ts:72 (gridShortfall)
- scenario: Split into two columns in a 200px-wide slot with `tracks: { cols: [40, 160] }` and an 80px minimum width. The check accepts because 160px of aggregate floor fits, but the first pane gets a 40px track. Strict should refuse before changing the tree.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts
- size: design
- cause: uniform-cell arithmetic for tracked layout
- confidence: sure

## Strict column split can allocate less width than the widest pane needs
- where: src/split-fit.ts:51 (columnsShortfall)
- scenario: Wrap a pane with a 100px width floor using a 2×2 split with `config: { fill: false, defaultItemSize: 60 }` and a 240px-wide strict slot. The width check budgets 100px per column and passes, but the new column groups have no hints, so the outer strip gives each 60px. The split should refuse when the column cannot hold its pane's floor.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts
- size: design
- cause: configured column extents omitted
- confidence: sure

## Unsplit can overwrite the survivor's placement after a second collapse
- where: src/split.ts:661 (unsplitNode)
- scenario: A root contains an auto-unsplit group P with an outer width of 400px. P contains only G, whose placement width is 180px, and G contains only A. Explicitly unsplitting G moves A into P, then unregistering G auto-unsplits P and gives its 400px root slot to A. The first unsplit resumes and overwrites A's width with G's 180px from inside the vanished P. A should keep the outer slot.
- evidence: read
- severity: medium
- fix: src/split.ts, src/store/move/settle.ts
- size: function
- cause: placement restoration after ancestor coalescing
- confidence: sure

## Strict root column split charges inner padding the columns never receive
- where: src/split.ts:335 (assertSplitFits)
- scenario: Split an empty root with existing `padding: 10` into 2×2, without a padding override, passing a 100×100 strict viewport and 40×40 pane floors. The outer strip retains its padding and has 80×80 inside, enough for two 40px-wide columns and two 40px-high panes. The check charges another 20px of padding inside each new column and rejects the split. Those new groups only receive the call's config and have no padding.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: outer and inner spacing conflated
- confidence: sure

## Strict column split overlooks fixed siblings that consume the columns' width
- where: src/split.ts:349 (assertSplitFits)
- scenario: Reconfigure a root of width 300px holding one visible child with a fixed width of 200px and no minimum. Split it into 2×2 with a strict minimum pane width of 80px and sufficient height. The outer check budgets zero for the old child and 80px per column, then commits. The old child keeps its 200px and the new columns get 50px each. Strict should refuse before mutating.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: design
- cause: retained pixel placements omitted from the fit check
- confidence: sure

## Strict splitInto checks the requested minimum without applying it to either pane
- where: src/split.ts:431 (assertSplitIntoFits)
- scenario: Split an existing pane with a 150px preferred width and a hintless pane into a 200px-wide slot with an 80px strict minimum. The 160px floor sum fits and the split commits, but the resulting strip still uses the 150px preferred width and gives the other pane 50px. An accepted split should enforce the requested floors.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: fit check floors differ from committed hints
- confidence: sure

## Strict wrap checks a raised target floor that the resulting strip never applies
- where: src/split.ts:543 (applyWrap)
- scenario: Wrap a hintless target in a 200px-wide strip using `config: { fill: false }` and an 80px strict minimum width. The check budgets 80px for each pane and passes. Only the new pane receives the floor as a hint, so the original sizes to the strip's zero default. The target should keep its requested minimum or the split should be refused.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: strict floor only persisted for new IDs
- confidence: sure

## Strict root strip split accepts an existing fixed pane below its floor
- where: src/split.ts:409 (assertSplitFits)
- scenario: Split a 200px-wide root with a visible child whose 40px placement size overrides its 80px minimum hint, as can happen when a host reduces a fixed pane's size. Request an 80px strict floor for the new pane. The check counts 160px and passes, but the existing child still renders at 40px. The flatten branch rejects the same conflict between a floor and a fixed size.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: retained pixel placements omitted from the fit check
- confidence: sure

## Unsplit carries an inner pin into a slot that was never pinned
- where: src/split.ts:672 (unsplitNode)
- scenario: A root holds an unpinned group G, and G's sole child A is pinned at index zero inside G. Unsplit G. Moving A carries its pin, and the replacement helper skips changing it because G had no pin. A ends up pinned in the root and interferes with later reordering even though the replaced outer slot was unpinned.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: line
- cause: absent outer pin leaves the inner pin intact
- confidence: sure

## Strict strip split accepts a pane count the destination refuses to lay out
- where: src/split.ts:409 (assertSplitFits)
- scenario: Wrap a pane into a strip with `config: { maxItems: 1 }`, a second pane, and a generous strict viewport. Both floors fit numerically, but strip's count cap sends the new pane to `unplaced`. Strict should refuse before committing a split that cannot show both panes. The same check is missing when flattening into a capped strip.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: strip count limits omitted from strict preflight
- confidence: sure

## Strict grid split rejects a pane that fits across its retained span
- where: src/split-fit.ts:85 (gridShortfall)
- scenario: In a 200px-wide root grid with two columns, retain a pane with `span: { cols: 2 }` and a 150px minimum width, then add a new pane with a 60px floor on the next row using a strict root split. The old pane has 200px and the new pane has 100px, but the check requires two cells of 150px and rejects the split.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts
- size: design
- cause: per-pane floors treated as per-cell floors
- confidence: sure

## Wrapping a zoomed pane silently turns off the parent's zoom
- where: src/split.ts:559 (applyWrap)
- scenario: A horizontal strip with visible A and B sets `zoom` to A. Split A vertically, which moves A into a wrapper. The parent keeps zoom pointing to A, now a grandchild, and shows B again. The wrapper occupies A's former slot and should remain zoomed.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: zoom reference omitted during slot replacement
- confidence: sure

## Wrapping duplicates sticky placement onto the old pane inside the group
- where: src/split.ts:544 (applyWrap)
- scenario: Split a sticky pane in a scrolling horizontal strip into a vertical scrolling strip. The wrapper inherits `sticky: true` and keeps the original horizontal sticky slot, but the original pane also retains `sticky: true` and sticks vertically inside the wrapper. The split design transfers placement to the wrapper and resets the pane's placement for its new parent.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: only selected placement keys are cleared
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 15 findings, files read: 3 -->
