## A wrapped split can throw after an autoUnsplit parent dissolves
- where: src/split.ts:457 (applyWrap)
- scenario: Inside a two-child autoUnsplit group (such as one made by splitInto), pin a pane and split it on the other axis. Moving the pane can dissolve its old parent and lift the new group into the grandparent. If the grandparent has allowsPinning: false, setPinned then throws after the new tree has already been built. The old pin should only be transferred if the new group still occupies that parent's slot.
- evidence: read
- severity: medium
- size: line
- cause: pin transfer uses an index from a dissolved parent
- confidence: sure

## Strict two-axis split accepts a column narrower than its pane's minimum
- where: src/split-fit.ts:60 (columnsShortfall)
- scenario: Split a pane with a 150px minimum width into a 2×2 tiling in a 240px slot with zero spacing and no other floors. The fit test adds column floors (150 + 0) and accepts. The outer filled strip sees two new groups without minimum-width hints and gives each 120px, so the original pane's column cannot accommodate its 150px floor.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts
- size: function
- cause: column floors are checked but never reach the outer layout
- confidence: sure

## Strict grid split checks a different column count than the grid will use
- where: src/split.ts:299 (assertSplitFits)
- scenario: Split into four with cols: 2, config: { cols: 4 }, a 300px-wide slot and a 100px strict pane floor. The fit test accepts two 150px columns, but gridConfig lets config.cols win and the layout produces four 75px columns. The split should fail before mutation. Omitting cols and passing orientation: 'tall' can also make the preflight disagree with the layout, since preflight always uses the default wide formula.
- evidence: read
- severity: medium
- size: function
- cause: strict preflight bypasses effective grid configuration
- confidence: sure

## Strict root splits ignore floors on the existing children they lay out
- where: src/split.ts:290 (assertSplitFits)
- scenario: A root already contains two visible panes with 100px horizontal minimums. Call split on the root with direction: 'x', one new pane, and a strict 180px slot with a 40px new-pane floor. Preflight models the root itself and the new pane, accepts, and then reconfigures the root to lay out all three children in a slot where even the original two cannot fit.
- evidence: read
- severity: medium
- size: function
- cause: reconfigure preflight counts the root as a pane and omits its children
- confidence: sure

## Grafting a move-locked root at an explicit index throws after attachment
- where: src/snapshot.ts:244 (graft)
- scenario: Save a parented pane with lock.move via serialize(store, { root }), then use the README's graft call with { at: 0 } against another store. Graft registers the subtree with the restored lock, then reorderInParent throws LockedError. The entire subtree remains attached at the end and retrying collides with it. Any refusal must occur before attaching the subtree.
- evidence: read
- severity: medium
- size: function
- cause: graft preflights the parent's arrange lock but omits the root's move lock
- confidence: sure

## An indexed graft drops the saved grid cell when it moves the grafted root
- where: src/snapshot.ts:244 (graft)
- scenario: Save a pane assigned to grid cell { col: 2, row: 1 }, then graft it at index 0 in a grid that already holds another child. Its restored placement initially has the cell, but reorderInParent deletes it as soon as the root moves from the appended index. The pane then flows from index 0 despite graft promising to restore the saved root placement.
- evidence: read
- severity: medium
- size: function
- cause: ordinary reorder semantics clear the just-restored cell
- confidence: sure

## Migrated split leaves retain pin indexes from their former parent
- where: src/snapshot.ts:509 (migrateToV5)
- scenario: In a v4 split with childOrder [a, b, c], pin c at index 2 and save the tree a | (b | c). Migration makes c child 1 of a new two-child group but keeps pinned: 2. After inserting a pane into that group the ordering code resolves c's held slot as 2, so the new pane can take the very index c should hold.
- evidence: read
- severity: medium
- size: function
- cause: reparenting copies a parent-relative pin without reindexing
- confidence: sure

## Flattening a multi-pane split can reverse the new panes past a pinned sibling
- where: src/split.ts:377 (applyFlatten)
- scenario: In an x strip with order [target, pinned, other] and the middle pane pinned at 1, split target into three with newIds [n1, n2]. The reorder for n1 requests index 1 and lands at 2. The reorder for n2 requests 2 and inserts before n1, reversing the supplied order. Both panes can fit in order after the pin.
- evidence: read
- severity: medium
- size: function
- cause: insertion advances from the requested index instead of the actual slot
- confidence: sure

## A pinned group can lose its slot to a pinned neighbor when unsplit
- where: src/split.ts:544 (unsplitNode)
- scenario: Parent order is [group, pinnedSibling, other], with the first two nodes pinned at 0 and 1. Unsplit group with one child. The move places the survivor at 2 because group still holds 0. setPinned also cannot put the survivor at 0 while group holds it. Removing group leaves [pinnedSibling, survivor, other] and clamps the pins to those swapped positions, instead of having the survivor inherit index 0.
- evidence: read
- severity: medium
- size: function
- cause: slot transfer runs while the dissolved group still holds the pin
- confidence: sure

## Wrapping a grid pane can discard the cell the replacement group should inherit
- where: src/split.ts:429 (applyWrap)
- scenario: Split the first child of a grid with several children, where that child has an explicit cell. The group is registered at the end with the copied cell, then reordered to the first index. The reorder deletes the group's cell, so the replacement group flows into an available cell instead of occupying the target's old cell.
- evidence: read
- severity: medium
- size: function
- cause: reordering the replacement clears its inherited cell
- confidence: sure

## The grid split type says tracked grids have no draggable gutters
- where: src/split-types.ts:54 (SplitInput)
- scenario: Split with direction: 'grid', cols: 2, and config: { tracks: { cols: [{ share: 1 }, { share: 1 }] } }. With affordances enabled the grid emits a draggable column seam and writes the track list through config. The type comment tells callers a grid split has no draggable gutters and sends them to nested strips.
- evidence: read
- severity: low
- size: line
- cause: grid split documentation predates track resizing
- confidence: sure

## A wrapped grid split applies the target's old span twice
- where: src/split.ts:444 (applyWrap)
- scenario: A pane spans two columns in its parent grid. Split that pane with direction: 'grid', into: 2 and cols: 2. The outer replacement group correctly inherits the two-column span, but the original pane keeps it inside the new grid as well. It consumes the entire first row and the new pane flows to a second row instead of sitting beside it in the second cell.
- evidence: read
- severity: medium
- size: function
- cause: wrap clears selected sizing fields instead of resetting the target's placement
- confidence: sure

## Unsplit carries a survivor's inner gutter size into the outer slot
- where: src/split.ts:548 (unsplitNode)
- scenario: Use a filled horizontal strip with two slots, one occupied by a flexible nested horizontal group. Resize a gutter in the inner group to leave its surviving pane with a 120px width, remove the other inner pane, and call unsplit. The outer group's placement has no size, so the merge keeps the survivor at 120px instead of giving it the group's flexible slot.
- evidence: read
- severity: medium
- size: function
- cause: merging the group's placement preserves sizing keys absent from the outer slot
- confidence: sure

## A strict linear split can accept a new pane below its requested floor
- where: src/split.ts:446 (applyWrap)
- scenario: Split a pane with a 160px preferred width into two panes in a 200px slot, using an 80px strict minimum for both. The check accepts because 160px of floors fits. The original preferred width stays 160px, and the new pane is created without a minimum hint, so the filled strip assigns it the remaining 40px.
- evidence: read
- severity: medium
- size: design
- cause: strict minimums inform preflight but do not constrain the resulting allocation
- confidence: sure

## Strict strip checks ignore an axis override that the new strip honors
- where: src/split.ts:314 (assertSplitFits), src/split.ts:338 (assertSplitIntoFits)
- scenario: Wrap with direction: 'x', config: { axis: 'y' }, an available size of 200×100px, and two 80px height floors. The strict check measures width as the main axis and accepts because the largest height floor fits. The written config stacks the panes vertically, where their height floors need 160px. splitInto likewise writes the override after checking the unmerged axis.
- evidence: read
- severity: medium
- size: function
- cause: strip fit validation uses the requested axis before config precedence
- confidence: sure

## Split snapshot migration loses the configured direction when no tree was saved
- where: src/snapshot.ts:472 (migrateToV5)
- scenario: Save a v4 headless store with a split container configured with direction: 'vertical', two visible children, and no persisted container.state. The old strategy builds its initial layout vertically from the config. Hydrating it under v5 creates a horizontal strip, changing which way the panes are tiled even though the saved direction is available.
- evidence: read
- severity: medium
- size: line
- cause: stateless fallback hard-codes a horizontal axis
- confidence: sure

## Migrating v4 split trees drops the configured pane gap
- where: src/snapshot.ts:407 (stripConfigFor)
- scenario: A v4 split tree saves gutterSize: 16. The old layout gives every pair of branches 16px of space between their rectangles. Migration writes strips with no gap on either the root or its nested groups, so the panes abut even though strip has a corresponding gap option.
- evidence: read
- severity: low
- size: function
- cause: strip config reconstruction never translates gutterSize
- confidence: sure

## Splitting the active tab can display an unrelated tab
- where: src/split.ts:442 (applyWrap)
- scenario: A stack shows its second tab via activeId. Split that visible pane, with the default stack fallback rules. The generated group replaces the pane in childOrder, but activeId still points to the pane now nested inside that group. The stack falls back to its first child and the result of splitting the selected tab disappears from view.
- evidence: read
- severity: medium
- size: function
- cause: replacing a child slot leaves the stack's active selection on the old child
- confidence: sure

## Strict root reconfiguration misses spacing the existing config retains
- where: src/split.ts:313 (assertSplitFits)
- scenario: A 100px-wide root strip has padding: 30 and an existing visible pane with a 30px minimum width. Split the root on x with one new pane and a 30px strict width floor. Preflight counts 60px of pane floors and assumes zero padding because input.config is omitted. Reconfiguration retains the old padding through the config merge, so only 40px remains for the two panes and their 60px of floors.
- evidence: read
- severity: medium
- size: function
- cause: preflight reads only the patch rather than the merged configuration
- confidence: sure

## Files read

src/snapshot.ts
src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 19 findings, files read: 4 -->
