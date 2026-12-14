## Strict grid splits accept pixel tracks that are narrower than a pane's floor
- where: src/split-fit.ts:72 (gridShortfall)
- scenario: Split into two columns at 300px wide with `config: { tracks: { cols: [40, 260] } }` and an 80px minimum width for both panes. The check budgets two 80px cells and accepts, but grid renders the first pane in the configured 40px track. The split should throw before registering panes.
- evidence: read
- severity: medium
- fix: src/split-fit.ts, src/split.ts
- size: function
- cause: uniform-cell arithmetic ignores configured tracks
- confidence: sure

## Strict grid splits accept panes that exceed the grid's capacity
- where: src/split.ts:371 (assertSplitFits)
- scenario: Split a visible panel into a two-pane grid with `config: { cols: 1, maxRows: 1 }` and a positive minimum for each pane, in a 400px square. Tiling reserves one cell and the size check passes, so the new pane is registered and immediately unplaced. Strict admission should refuse when a pane cannot get a cell.
- evidence: read
- severity: medium
- size: function
- cause: tiling dimensions are checked without checking reservations
- confidence: sure

## Strict root splits charge inner columns for padding that only the root has
- where: src/split.ts:335 (assertSplitFits)
- scenario: Split an empty root with retained `padding: 10` into `[2, 2]` with no config overrides, a 100×100 extent and a 40×40 minimum. The checker charges both levels of padding and refuses. The actual new columns have no padding, leaving 40px per column and 40px per pane in the full column.
- evidence: read
- severity: medium
- size: function
- cause: root config reused as inner column config in preflight
- confidence: sure

## Strict two-axis root splits can leave the new columns narrower than their floors
- where: src/split.ts:587 (applyReconfigure)
- scenario: In a 300px-wide root, keep a visible child with `placement.size.w = 250` and split both ways into `[2, 2]` with a 60px pane minimum. The check budgets the existing child's zero minimum and 60px for each column, so it passes. The actual strip honors the reserved 250px and its two hintless column groups divide the remaining 50px, leaving each pane 25px wide.
- evidence: read
- severity: medium
- size: function
- cause: preflight budgets floors the outer strip does not use
- confidence: sure

## Splitting an active tab selects a different tab when fallback is enabled
- where: src/split.ts:560 (applyWrap)
- scenario: In a stack with visible tabs A and B, set `activeId: A` and `fallback: 'next'` and split A. Moving A into its wrapper runs fallback and switches to B. The late replacement check now sees B and skips selection, so the user stops seeing the pane they just split. The wrapper should inherit A's active slot.
- evidence: read
- severity: medium
- size: function
- cause: active tab read after move fallback
- confidence: sure

## Unsplit loses the active slot when removing a sole-child tab wrapper
- where: src/split.ts:679 (unsplitNode)
- scenario: In a stack with visible children G and B, select G and set `fallback: 'next'`. G has one visible child and no auto-prune. Unsplit moves the survivor up, then unregistering G activates B. The subsequent active-slot replacement skips because G is no longer active, so the survivor of the active tab is hidden.
- evidence: read
- severity: medium
- size: function
- cause: active tab read after unregister fallback
- confidence: sure

## Strict grid reconfiguration rejects a pane whose span gives it enough room
- where: src/split-fit.ts:82 (gridShortfall)
- scenario: Reconfigure a 200px-wide root grid with two 100px columns. Its existing pane spans both columns and has a 150px minimum width. One new pane with an 80px floor can go on the next row. The check demands 150px for each column and refuses, although the existing pane spans 200px and the new one gets 100px in the default squeeze layout.
- evidence: read
- severity: medium
- fix: src/split-fit.ts, src/split.ts
- size: function
- cause: pane floors are treated as single-cell floors regardless of span
- confidence: sure

## Strict strip splits can leave the existing pane below the floor supplied for it
- where: src/split.ts:141 (strictHints)
- scenario: Wrap a pane whose preferred width is 40px and whose own hints have no minimum. Split horizontally with a 300px slot and a 120px strict width floor. Preflight checks 120px for both panes, but only the new pane gets that minimum in its hints. The strip honors the original pane's preferred 40px and gives the new one the rest, so the result violates the floor the call just checked.
- evidence: read
- severity: medium
- size: function
- cause: the strict floor only reaches newly registered nodes
- confidence: sure

## Strict strip admission ignores a configured item cap
- where: src/split.ts:409 (assertSplitFits)
- scenario: Wrap a visible pane into a horizontal strip with `config: { maxItems: 1 }`, a 400px slot and a positive floor for both panes. The size check succeeds and the strip immediately withholds the second pane. The same check-by-size-only behavior occurs for `splitInto` configured with this cap.
- evidence: read
- severity: medium
- size: function
- cause: strip admission omits capacity filtering
- confidence: sure

## A wrapping split can destroy a parent group with a destroy lock
- where: src/split.ts:448 (splitNode)
- scenario: Start with an `autoUnsplit` group containing one pane, set the group's `lock.destroy`, then split the pane across the group's axis without force. The wrapper becomes the group's second child. Moving the original pane into it leaves one child in the group and triggers automatic unsplit while locks are suspended. The group is destroyed even though automatic unsplit is supposed to leave a destroy-locked group alone.
- evidence: read
- severity: medium
- size: function
- cause: suspended locks also cover automatic coalescing
- confidence: sure

## Wrapping copies an outer sticky placement into the inner strip
- where: src/split.ts:544 (applyWrap)
- scenario: Split a pane with `placement.sticky: true` inside a scrolling strip and configure the new strip with `overflowMode: 'scroll'` as well. The wrapper inherits the outer sticky slot, but the original pane still has `sticky: true` and becomes sticky against the new strip's scroll offset too. The split design transfers the old placement to the wrapper and starts the pane with empty placement in its new parent. The same carryover happens in the first column of a two-axis wrap.
- evidence: read
- severity: medium
- size: function
- cause: inner placement cleanup only removes selected layout keys
- confidence: sure

<!-- src/snapshot.ts does not exist at 2bd5b2955de1a98cdd1927fddfdaec7942da8200. The implementation moved to src/snapshot/ before this commit. -->

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 11 findings, files read: 3 -->
