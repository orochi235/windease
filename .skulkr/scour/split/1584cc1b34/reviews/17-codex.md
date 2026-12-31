## Strict wrapping measures the old slot even when the renderer gives the new wrapper a smaller one
- where: src/split/fit.ts:281 (assertReplacementDrawn)
- scenario: A hosted custom layout gives ordinary panels a 240 × 200 slot and gives group items a 90 × 200 slot, a distinction it can make through LayoutItem.kind. Split a drawn panel horizontally with a 100px minimum width per pane and pass its current 240 × 200 size. The wrapper is placed, so the presence-only check passes, and the inner fit check runs at 240px. The actual 90px wrapper cannot fit either pane at its requested width. Admission should check the wrapper's actual placed extent when the parent can supply it.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: replacement geometry reduced to a presence check
- confidence: sure

## A headless strict flatten can pass without asking the registered row renderer
- where: src/split/fit.ts:494 (flattenShortfall)
- scenario: Register a row layout that only draws panes with a lane placement key, like the lanes strategy in src/split.strict.test.ts. Give the target a lane, then call split with strict.size and no rowSize before mounting or recording a viewport. resolveMode chooses flatten, but the new pane has no lane. Admission uses the built-in strip, which places both panes, and returns before ever invoking the registered layout. The strict call succeeds even though the renderer will drop the new pane at every viewport.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: synthetic slot check hardcodes strip when no viewport is available
- confidence: sure

## A strict two-axis split uses different measurements for its column widths and their contents
- where: src/split/fit.ts:155 (columnsPlacementShortfall)
- scenario: Use the measured nested-container pattern in src/split.strict.test.ts, with a limits hook that reports the content's measured width as its minimum. The target's child last measured 200px in its host, but the caller hands in its updated 80px width in strict.naturalSizes. Split the target into a 2 × 2 grid of strips in a 200px-wide slot with an 80px requested pane floor. The outer built-in row projects the left column without the caller's measurement override and counts a 200px floor beside the right column's 80px floor. It rejects even though the handed measurements allow two 100px columns. The column allocation and the checks inside each column should use the same measurements.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: missing strict measurement reader on column items
- confidence: sure

## A second view can veto a strict split on panes it never draws
- where: src/split/limits.ts:87 (shownChildren)
- scenario: Attach two measured ContainerHosts to the same strip with disjoint includeChild filters. The first host draws pane A and its proposed sibling N and has room for both. The most recently attached host draws only B. Strictly split A along the row axis using the first view's viewport as rowSize. The default host filters both A and N out of the admission items, so flattenShortfall reports zero available panes even though the view that draws A can place them both. Mounting a second view should not make an otherwise fitting split fail on that account.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: design
- cause: default-view selection ignores which view draws the split target
- confidence: sure

## Files read

src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts
src/split/row.ts

<!-- done: 4 findings, files read: 8 -->
