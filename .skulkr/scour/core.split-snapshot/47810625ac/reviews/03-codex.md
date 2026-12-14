## Grafting a move-locked subtree at an explicit index throws after attaching it
- where: src/snapshot.ts:244 (graft)
- scenario: Serialize a member with `lock.move`, then graft it into a different store with `{ at: 0 }`. Registration restores the root's move lock, and the subsequent reorder throws even if it would be a no-op. The subtree remains attached after the reported failure.
- evidence: read
- severity: medium
- size: function
- cause: the insertion reorder checks a lock restored during registration
- confidence: sure

## Explicit graft position can discard the saved grid cell
- where: src/snapshot.ts:244 (graft)
- scenario: Save a grid child with `placement.cell`, then graft it into a new grid with an explicit index before an existing sibling. The internal reorder clears the saved cell on a position change, so the child auto-flows instead of retaining the root placement promised by the snapshot API. Omitting the index preserves the cell.
- evidence: read
- severity: medium
- size: function
- cause: insertion uses the public reorder path that releases the cell
- confidence: sure

## Legacy split migration leaves pane pins pointing at their old slots
- where: src/snapshot.ts:509 (migrateToV5)
- scenario: A v4 split lists A, B and C, with C pinned at index 2. Migrate a tree that nests B and C in a two-pane column. C is now at index 1, but its saved pin is still 2, an impossible slot in that column. Pins should be normalized against the rebuilt child order.
- evidence: read
- severity: medium
- size: function
- cause: migration copies parent-relative pin indices across reparenting
- confidence: sure

## Wrapping a pinned pane can throw after an auto-unsplit lifts the new group
- where: src/split.ts:457 (applyWrap)
- scenario: A nested auto-unsplit group has one pane, pinned at 0, and its parent has `allowsPinning: false`. Split the pane in wrap mode. Moving it into the new group leaves that group as the old parent's sole child, so the old parent dissolves and lifts the group. The final attempt to restore the pane's pin now throws in the grandparent, after the split and collapse have already mutated the tree.
- evidence: read
- severity: medium
- size: function
- cause: pin transfer assumes the original parent still owns the wrapper
- confidence: sure

## Flattening beside a pinned sibling reverses new panes
- where: src/split.ts:378 (applyFlatten)
- scenario: A horizontal strip holds A, B pinned at 1, then C. Split A into three with `newIds: [X, Y]`. The first insertion requests slot 1 but lands at 2 around B. The second also lands at 2 and pushes X right, producing A, B, Y, X, C instead of A, B, X, Y, C.
- evidence: read
- severity: medium
- size: function
- cause: the insertion cursor tracks the requested index instead of the actual landing index
- confidence: sure

## Wrapping a grid pane discards the cell the group is taking over
- where: src/split.ts:429 (applyWrap)
- scenario: A grid holds a pane at an explicit cell, followed by another pane. Split the first pane into a strip group. The group is registered with the original cell, but moving it from the end of childOrder to the first pane's index clears that cell. The group auto-flows rather than taking over the original pane's cell.
- evidence: read
- severity: medium
- size: function
- cause: the internal index reorder clears copied grid placement
- confidence: sure

## Wrapping leaves the target's old placement on both sides of the group
- where: src/split.ts:443 (applyWrap)
- scenario: Split a grid pane with `placement.span: { cols: 2 }` into a new grid. The outer group needs the span to occupy the original slot. The target keeps the same span inside the new grid and claims two cells there as well. The target should start with empty placement as specified for wrap mode. The column-building path has the same partial reset.
- evidence: read
- severity: medium
- size: function
- cause: wrap copies the whole placement but resets only selected keys on the target
- confidence: sure

## Strict grid split checks a different column count than layout
- where: src/split.ts:299 (assertSplitFits)
- scenario: Wrap into a three-pane grid with `cols: 2`, `config: { cols: 3 }`, a 180×200 slot, and an 80px minimum width on the original pane. Strict checks two columns and accepts 160px as sufficient. The written config makes three 60px cells. Automatic counts selected by grid options such as `orientation` can also disagree with the check.
- evidence: read
- severity: medium
- size: function
- cause: strict uses the top-level cols or its own default instead of the effective grid tiling
- confidence: sure

## Strict grid split assumes equal cells even when config sets their sizes
- where: src/split-fit.ts:66 (gridShortfall)
- scenario: Split a pane with an 80px width floor into a two-column grid in a 200px slot and pass `config: { cell: { w: 60 } }`. Strict accepts because two 80px floors fit in 200px. Grid uses 60px cells, so the pane is below its floor. Configured tracks can likewise produce unequal cell sizes.
- evidence: read
- severity: medium
- fix: src/split.ts, src/layout/grid.ts
- size: design
- cause: the fit model assumes uniform division of the available space
- confidence: sure

## Strict root splits ignore the children already occupying the root
- where: src/split.ts:289 (assertSplitFits)
- scenario: Reconfigure a visible 200px-wide root holding two children with 90px width floors. Split along x with one new pane and a strict width floor of 60px. Validation adds a floor for the root itself and one for the new pane, then accepts. Reconfigure keeps the two existing children, so the row would need at least 240px.
- evidence: read
- severity: medium
- size: function
- cause: reconfigure is validated as if the root becomes one of its own panes
- confidence: sure

## Strict nested split accepts columns too narrow for their contents
- where: src/split-fit.ts:51 (columnsShortfall)
- scenario: Split into two columns with one row each in a 200px-wide slot. The original pane has a 140px width floor and the new pane has a strict 40px floor. The check adds 140 and 40 and accepts. The outer strip sees two group nodes without width hints and divides the space into two 100px columns, so the original pane is below its cross-axis floor.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: design
- cause: derived column floors never reach the outer strip's sizing
- confidence: sure

## Strict strip split checks the requested axis after config overrides it
- where: src/split.ts:313 (assertSplitFits)
- scenario: Wrap with `direction: 'x'`, `config: { axis: 'y' }`, a 200×100 slot, and an 80px height floor for each pane. Strict checks an x row and accepts the cross-axis height of 100px. The new y strip actually needs 160px of height. `splitInto` has the same disagreement between its strict check and the config it writes.
- evidence: read
- severity: medium
- size: function
- cause: fit reads the requested axis while layout reads the merged axis
- confidence: sure

## Grid split documentation incorrectly rules out resize gutters
- where: src/split-types.ts:53 (SplitInput)
- scenario: Pass `config: { resizable: true, tracks: { cols: [{ share: 1 }, { share: 1 }] } }` to a two-column grid split. Grid emits a draggable track seam and updates the column tracks when it is used. With available cells, grid can also emit span-writing affordances. The input documentation says callers must use `both` for draggable gutters.
- evidence: read
- severity: low
- size: line
- cause: grid affordance documentation predates span and track resizing
- confidence: sure

## Strict split rejects panes that fit with a documented negative gap
- where: src/split.ts:275 (spacingOf)
- scenario: Split along x with two 60px width floors, a 110px slot and `config: { gap: -10 }`. Strip supports negative gaps and can place both panes at 60px with 10px of overlap. Strict normalizes the gap to zero and refuses with a 120px requirement.
- evidence: read
- severity: medium
- size: line
- cause: fit discards negative spacing that strip uses for overlap
- confidence: sure

## Strict reconfigure omits spacing retained from the existing root config
- where: src/split.ts:313 (assertSplitFits)
- scenario: A root has one existing pane with an 80px width floor and a strip config with padding 20px. Reconfigure it along x with one new pane, a strict 80px width floor, a 180px viewport and no config override. Strict checks 160px and accepts. Reconfigure uses a merge patch, retains the padding, and leaves only 140px for the two panes.
- evidence: read
- severity: medium
- size: function
- cause: strict reads only the incoming config but reconfigure merges it with the existing config
- confidence: sure

## Unsplit can throw after auto-prune lifts the survivor past the pin's parent
- where: src/split.ts:549 (unsplitNode)
- scenario: A zone that disallows pinning contains an auto-unsplit container P. P's only child is G, pinned at 0, with auto-prune enabled and a sole child X. Unsplit G. Moving X to P prunes G, which triggers P's auto-unsplit and lifts X into the zone. The original unsplit then tries to restore G's pin on X in the zone and throws after both groups are gone.
- evidence: read
- severity: medium
- size: function
- cause: placement transfer runs after nested settling can lift the recipient again
- confidence: sure

## Legacy split conversion can hide broken parent-child links before validation
- where: src/snapshot.ts:509 (migrateToV5)
- scenario: An edited v4 snapshot lists B in a split container's childOrder and tree, but B's membership still names its old parent. The matching test checks the leaf's existence and order entry only. Conversion overwrites B's membership before hydrate validates it, so an invalid snapshot can replace the current store instead of being rejected.
- evidence: read
- severity: low
- size: function
- cause: migration rewrites the links that the later validator needs to check
- confidence: sure

## Strict flatten accepts a new pane that a fixed-size target leaves no room for
- where: src/split.ts:305 (assertSplitFits)
- scenario: A horizontal strip has one pane with `placement.size: { w: 200 }` in a 200px viewport. Split it along x with a strict 80px width floor for each pane. The check accepts because 160px fits, but flatten keeps the old pane's 200px request and gives the new pane no stored floor. The new pane receives 0px.
- evidence: read
- severity: medium
- size: function
- cause: the strict check reserves floor space that flatten never reserves in the rendered row
- confidence: sure

## Legacy split migration loses configured gutters and fallback orientation
- where: src/snapshot.ts:472 (migrateToV5)
- scenario: Restore a v4 binary split with `gutterSize: 16`. The old strategy reserved 16px between panes, but the new strip config has no gap, so the recovered layout has none. If a vertical split has drifted tree state and falls back to a flat strip, the same config overwrite also converts its saved vertical direction to horizontal.
- evidence: read
- severity: medium
- size: function
- cause: migration replaces the old config without translating surviving options
- confidence: sure

## Files read

src/snapshot.ts
src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 19 findings, files read: 4 -->
