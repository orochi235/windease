## Indexed graft leaves a locked subtree attached after throwing
- where: src/snapshot.ts:244 (graft)
- scenario: Serialize a panel with `lock.move: true` as a subtree and graft it with `{ at: 0 }` into an unlocked parent with one child. The root is registered with its restored move lock, so the reorder throws after registration. The subtree remains attached at the end and retrying fails with a duplicate ID. The requested graft should either finish at the requested slot or reject before attachment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restored root lock checked after registration
- confidence: sure

## Wrapping a grid pane clears the cell that the replacement group should inherit
- where: src/split.ts:429 (applyWrap)
- scenario: Split a panel explicitly placed at `{ col: 2, row: 1 }` in a grid. The replacement group is registered with the copied cell, then `reorderInParent` clears it when moving the group to the target's order index. The split appears in a flow cell instead of the explicitly reserved slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement transfer precedes a reorder that releases cells
- confidence: sure

## Unsplit can pin a surviving pane in a different slot from its group
- where: src/split.ts:549 (unsplitNode)
- scenario: A parent contains `[group, sibling, other]`, with `group` pinned at index 0 and `sibling` pinned at index 1. The group's sole child moves around both pins to index 2 and is pinned there. Removing the group yields `[sibling, child, other]` with both pins rewritten. The child should take slot 0 and the sibling should keep slot 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group still holds its pin during the survivor's placement
- confidence: sure

## Strict grid split checks a different column count from the grid it creates
- where: src/split.ts:299 (assertSplitFits)
- scenario: Split into four panes with `cols: 2`, `config: { cols: 4, overflowMode: 'scroll' }`, an available width of 200px and an 80px width floor on the original pane. The strict check uses two columns and accepts. The resulting grid uses four columns because `config` wins, requiring 320px with the original pane's minimum. Strict should reject before creating nodes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preflight bypasses effective grid configuration
- confidence: sure

## Strict root split ignores the retained spacing and existing panes
- where: src/split.ts:285 (assertSplitFits)
- scenario: An existing x-strip root has one visible child with a 90px width floor and 10px padding. Split it in place along x with a new pane, a strict width of 100px and no config override. Validation uses the root's hints and the incoming config alone, so it accepts even though the existing child's floor and retained padding already require 110px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preflight models a fresh group for an in-place reconfiguration
- confidence: sure

## Strict split checks the requested axis even when config overrides it
- where: src/split.ts:314 (assertSplitFits)
- scenario: Wrap a pane with `direction: 'y'`, `config: { axis: 'x' }`, 100×200px of space and `strict.minSize` of 70×70px. The y-axis check passes, then the created x-strip needs 140px of width for the declared floors. The same discrepancy occurs in `assertSplitIntoFits` when config overrides the requested axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit checks use nominal axes instead of effective strip axes
- confidence: sure

## Flattening multiple panes reverses their order after a pin
- where: src/split.ts:378 (applyFlatten)
- scenario: An x-strip starts `[target, pinned, sibling]` with the middle child pinned at index 1. Split `target` into three with `newIds: [a, b]`. The first insertion is routed to index 2 and the second also requests index 2, pushing `a` back. The result is `[target, pinned, b, a, sibling]` instead of keeping the supplied pane order around the pin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: insertion cursor advances from the requested slot instead of the actual landing slot
- confidence: sure

## Strict two-axis split accepts columns too narrow for their panes
- where: src/split-fit.ts:61 (columnsShortfall)
- scenario: Split a member into `[2, 2]` in 110px of width with no spacing, an 80px width floor on the target in the first column, and a strict 30px width floor on the new panes. Validation adds the 80px and 30px column floors and accepts. The outer strip gets two groups without width hints and divides them into 55px columns, so the target only gets 55px of cross-axis width.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: design
- cause: column floor check assumes unequal allocation that the created groups do not request
- confidence: sure

## A two-axis split of an empty root creates an empty visible column
- where: src/split.ts:470 (applyReconfigure)
- scenario: Split an empty root with `direction: 'both'`, `into: [2, 1]` and the one required new pane ID. Both column containers are shown, but the only pane goes in the first and the second is empty. The filled outer strip gives the blank column half the width. The root cannot itself serve as the implied original pane inside a column, so the operation needs to validate or represent the root case explicitly.
- evidence: read
- severity: medium
- fix: src/split-types.ts
- size: design
- cause: root mode consumes wrap-mode IDs without filling the original pane slot
- confidence: sure

## Wrapping the sole pinned child of an auto-unsplit group can throw after restructuring the tree
- where: src/split.ts:457 (applyWrap)
- scenario: A pin-disabled zone contains an `autoUnsplit` group with one pinned child. Wrap that child by splitting on a different axis. Moving it into the new wrapper leaves the old group with just the wrapper, so the old group dissolves and lifts the wrapper into the zone. The final pin transfer calls `setPinned` in that pin-disabled zone and throws after the split has already changed the tree.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pin transfer assumes the captured parent survived coalescing
- confidence: sure

## Indexed graft drops the saved grid cell while append preserves it
- where: src/snapshot.ts:244 (graft)
- scenario: Save a grid panel whose subtree root has an explicit `placement.cell`, then graft into a compatible grid containing another child. Grafting with `{ at: 0 }` reorders the newly registered root and clears its cell, whereas appending keeps it. The documented subtree placement transfer should preserve the saved cell when specifying a child-order index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: landing reorder releases a restored placement key
- confidence: sure

## Legacy split migration keeps pins in the old parent's index space
- where: src/snapshot.ts:509 (migrateToV5)
- scenario: Restore a v4 split whose direct children are `[a, b, c]`, with `c` pinned at index 2 and the binary tree grouping `b` and `c`. Hydration puts `c` at index 1 inside the new nested group but leaves the pin at 2. Register another child in that group and reorder it to index 1. The stale pin now holds slot 2 and moves `c` there, although the migrated pane should hold its local slot 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: migration reparents leaves without translating their pin indices
- confidence: sure

## A grid split applies the original pane's span to both the wrapper and the inner pane
- where: src/split.ts:443 (applyWrap)
- scenario: A pane spans two columns in its parent grid. Split it into a two-column grid with one new pane. The wrapper copies the outer span as intended, but the original pane keeps the same span inside the new grid. It occupies both columns of the first row and pushes the new pane to a second row, instead of the two panes occupying one cell each.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrap removes selected placement keys instead of resetting placement for the new parent
- confidence: sure

## A saved snapshot shares nested placement objects with the live store
- where: src/snapshot.ts:93 (serializeNode)
- scenario: Save a pane with `placement.size: { w: 240 }`. A host edits the snapshot's nested size to 320 before using it as a layout preset. Because the placement bag was only shallow-copied, the live pane's size changes to 320 without any placement mutation, event, or notification. The saved value and live value should be independent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: serialized data retains nested references to live records
- confidence: sure

## Strict grid split accepts a fixed cell smaller than the pane floor
- where: src/split-fit.ts:77 (gridShortfall)
- scenario: Split into two columns with `config: { cell: { w: 60 } }`, a 100px minimum width on the target and 300px of available width. The strict check assumes equal cells made from the available extent and accepts. The grid uses the explicit 60px cell width ahead of the minimum, leaving the target below its floor.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: preflight assumes the available extent determines cell size
- confidence: sure

## Files read

src/snapshot.ts
src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 15 findings, files read: 4 -->
