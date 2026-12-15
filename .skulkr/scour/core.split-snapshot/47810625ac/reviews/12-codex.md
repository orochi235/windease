## Strict grid splits can reject panes that fit the configured tracks
- where: src/split-fit.ts:122 (gridShortfall)
- scenario: Wrap a pane with an 80px width floor in a two-column grid using `cell: { w: 50 }` and `tracks: { cols: [100, 100] }` in a 200px slot. The precheck rejects 80px against 50px, although the explicitly listed tracks override the cell width and both panes fit in 100px tracks.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: uniform-cell precheck ignores track overrides
- confidence: sure

## Strict grid splits admit tracks extending beyond the split slot
- where: src/split.ts:533 (assertSplitFits)
- scenario: Split into two grid columns with `tracks: { cols: [200, 200] }`, a 300px slot, and 50px width floors. The uniform precheck requires 100px and the actual check sees both panes at 200px, so the split succeeds even though the second pane extends 100px past the slot.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: placement validation checks dimensions without checking bounds
- confidence: sure

## Strict flattening can admit a pane that becomes too short in the parent row
- where: src/split.ts:567 (assertSplitFits)
- scenario: In a 600×200 filled x-strip with `crossAlign: 'center'`, a sibling has fixed width 300. The target has a preferred width of 180 and aspect 2, and its current rect is 300×150. Split the target along x with a strict 40×80 floor. The isolated simulation drops the fixed sibling, which switches the row to preferred sizing and gives the target 180×90. In the actual row the fixed sibling disables preferred sizing, so the target and new pane share the remaining 300px, leaving the target at 150×75 and below its floor.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: design
- cause: slot-local simulation changes the parent strip's sizing mode
- confidence: sure

## Strict two-axis root splits skip actual floor checks for retained siblings
- where: src/split.ts:493 (assertSplitFits)
- scenario: In a 300×200 filled x-strip with `crossAlign: 'center'`, the root's only visible child has aspect 4 and a 60px height floor. The child starts at 300×75. Strictly split the root into two columns and two rows with 40×40 floors for the new panes. The outer row now gives the retained child 100×25. Its nominal 60px floor fits across the row, but the code only checks the drawn rectangles of the new columns and admits the split.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: retained items are omitted from outer placement validation
- confidence: sure

## A nearby pin can move a dissolved group's first child past an unrelated sibling
- where: src/split.ts:868 (unsplitNode)
- scenario: A parent has order `[a, group, b, pinned, c]` with `pinned` held at index 3, and the group contains `[x, y, z]`. The move inserts the run after the pin while the group still occupies a slot. Removing the group then restores the pin at index 3 and leaves `[a, b, x, pinned, y, z, c]`. In the final order the three children can occupy `[a, x, y, pinned, z, b, c]`, starting at the group's former index while preserving the pin and sibling order.
- evidence: read
- severity: medium
- fix: src/pinning.ts
- size: function
- cause: run placement uses the interim order containing the departing group
- confidence: sure

## A sole survivor can carry its inner desktop state into the outer slot
- where: src/split.ts:883 (unsplitNode)
- scenario: A desktop group is displayed as a normal window on a parent desktop. Its sole child is shaded with `placement.minimized: true` inside the group. Dissolving the group merges the outer placement into the child's bag and clears four keys, leaving `minimized` set. The outer slot becomes shaded even though the group's placement did not request that state.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: incomplete clearing of the child's former parent-relative placement
- confidence: sure

The frozen commit moved `src/snapshot.ts` into `src/snapshot/`. The listed path is absent at this commit.

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 6 findings, files read: 3 -->
