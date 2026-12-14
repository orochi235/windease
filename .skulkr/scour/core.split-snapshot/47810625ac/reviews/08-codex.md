## Strict grid splits ignore explicit track widths and heights
- where: src/split.ts:419 (assertSplitFits), src/split-fit.ts:75 (gridShortfall)
- scenario: Wrap a pane in a two-column grid with `tracks: { cols: [30, 170] }`, a 200px viewport, and a strict 80px minimum width. Admission assumes two equal 100px columns and succeeds. The original pane occupies the first column at 30px and falls below the promised floor.
- evidence: read
- severity: medium
- size: function
- cause: fit check uses uniform tracks instead of resolved grid geometry
- confidence: sure

## Both-direction split accepts an empty outer group ID and then throws
- where: src/split.ts:113 (validateSplit), src/split.ts:558 (applyWrap)
- scenario: An app uses a text field for the outer group ID and brands its initially empty value with `asNodeId('')`. Supply it as the first of three otherwise unique group IDs for a 2×2 wrap with a strict minimum. Validation accepts it and the transaction raises the target's minimum hints, then throws on the empty ID. The tightened hints survive the failed split.
- evidence: read
- severity: low
- size: line
- cause: both-direction validation checks group count but wrap also checks outer ID truthiness
- confidence: sure

## Splitting a zoomed stack tab loses its zoom
- where: src/split.ts:627 (selectedSlot)
- scenario: Zoom a stack tab and split it into a wrapper. The stack's zoom still names the departed tab, so its next layout falls back to ordinary tab mode and brings the header back. Dissolving a zoomed one-child wrapper has the same problem. The replacement should inherit zoom, as it does in a strip.
- evidence: read
- severity: medium
- size: function
- cause: selection handoff only recognizes zoom on strips and can carry only one key
- confidence: sure

## A strict strip split can leave a new pane unplaced
- where: src/split.ts:450 (assertSplitFits), src/split.ts:491 (assertSplitIntoFits)
- scenario: A 200px-wide pane with a 160px preferred width is split horizontally into two panes with strict 80px floors and `overflowMode: 'unplaced'` on the new strip. The preflight accepts 80 + 80, but the strip's placement pass budgets 160 + 80 and leaves the new pane unplaced. Splitting into an existing pane uses the same floor-only check.
- evidence: read
- severity: medium
- size: function
- cause: strict preflight ignores strip's intrinsic-size admission
- confidence: sure

## Strict split admits a pane whose maximum blocks the new minimum
- where: src/split.ts:308 (applyStrictFloor), src/split.ts:463 (assertSplitFits)
- scenario: Wrap a 200px-wide pane with `hints.maxSize.w: 60` in a horizontal split and request strict 80px minimum widths. Validation passes and raises the original pane's minimum to 80, but strip still caps its width at 60. The split should refuse before changing the tree when its requested floor cannot be met.
- evidence: read
- severity: medium
- size: function
- cause: strict admission uses minimum hints without checking caps
- confidence: sure

## Two-axis strict admission assumes filled columns even when fill is disabled
- where: src/split.ts:391 (assertSplitFits), src/split-fit.ts:52 (columnsShortfall)
- scenario: Wrap a pane into a 2×2 split at 200×200 with `config: { fill: false }` and strict 50×50 floors. The width check budgets 100px across the columns. The new column groups have neither size hints nor a default item size so the outer strip gives each zero width, leaving every inner pane below its width floor.
- evidence: read
- severity: medium
- size: function
- cause: projected column floors are absent from the actual outer strip items
- confidence: sure

## Strict grid admission can approve a spanning pane and then drop rows
- where: src/split.ts:410 (assertSplitFits), src/split-fit.ts:91 (gridShortfall)
- scenario: Reconfigure a root to a one-column grid with `overflowMode: 'unplaced'`. The existing pane spans two rows and has a minimum height of 100px. Adding one new pane in a 180px-high root creates three rows, and strict admission passes at 50px per row. Grid's unplaced geometry uses a 100px floor per row and drops cells extending beyond the first row, including the original spanning pane.
- evidence: read
- severity: medium
- size: function
- cause: strict fit checks logical tiling and per-span floors without applying pixel overflow
- confidence: sure

## Unsplit can leave the survivor sticky in a slot that was never sticky
- where: src/split.ts:745 (unsplitNode)
- scenario: Split a normal pane in a scrolling strip, then mark the original pane sticky inside the wrapper's strip. Remove the new sibling and unsplit. The original pane now sticks at the start of the outer strip even though the wrapper's slot had no sticky placement. The sole survivor is supposed to inherit the wrapper's placement.
- evidence: read
- severity: medium
- size: function
- cause: merge patch clears only a few inner placement keys
- confidence: sure

## Wrapping a pane can dissolve its parent through a grandparent's arrange lock
- where: src/split.ts:506 (splitNode), src/split.ts:603 (applyWrap)
- scenario: An unlocked `autoUnsplit` group holds one pane inside a grandparent with `lock.arrange: true`. Split that pane across the other axis. Registering the wrapper adds a second child, and moving the pane into it triggers automatic dissolution. The nested unsplit sees the suspended arrange lock, destroys the original group, and changes the grandparent's order despite the lock. The automatic dissolution should be refused.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: automatic settlement inherits the split's suspended locks
- confidence: sure

## Strict flattening succeeds while the zoomed pane hides every new sibling
- where: src/split.ts:434 (assertSplitFits)
- scenario: A visible 300px-wide pane is zoomed inside a horizontal strip. Split it horizontally with strict 80px minimum widths. The split flattens into the parent and passes its width and count checks, but the parent keeps zooming the original pane and withholds the new one. A strict split should account for that active zoom and either make the new pane visible or refuse before mutating.
- evidence: read
- severity: medium
- size: function
- cause: same-axis flatten admission ignores the parent's zoom
- confidence: sure

## A rejected split from a move listener can still change the target's hints
- where: src/split.ts:507 (splitNode)
- scenario: A synchronous `node.moved` listener tries to split a different visible pane with strict minimum hints, and catches the store's structural reentrancy error to defer it. The original pane's hints have already changed by the time registration throws, so the enclosing move can publish or record changes from the rejected split.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: line
- cause: structural callback guard runs at registration after the hints write
- confidence: sure

`src/snapshot.ts` is absent from the worktree and commit `ae5146bb5d230424aa5087cf32a5926a2023b637`.

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 11 findings, files read: 3 -->
