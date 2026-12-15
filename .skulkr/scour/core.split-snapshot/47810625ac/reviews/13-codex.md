## Wrapping the sole pane of an auto-unsplit group destroys its parent
- where: src/split.ts:730 (applyWrap)
- scenario: Leave an autoUnsplit group with one pane by setting its destroy lock, closing the other pane, then clearing the lock. Split the survivor on the opposite axis to take the wrap path. Moving it into the new wrapper leaves the old parent with exactly one child, which triggers automatic unsplit. The wrapper is lifted out of the old parent, and slot restoration returns early because that parent disappeared. The split should replace one child in place without dissolving its parent.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/store/move/settle.ts
- size: design
- cause: intermediate move triggers coalescing even though the operation replaces a slot
- confidence: sure

## Strict scroll-strip splits admit panes extending beyond the available slot
- where: src/split.ts:417 (stripPlacementShortfall)
- scenario: Wrap a pane with preferred width 180 in a horizontal split with overflowMode scroll, strict width 160, and a 60 px width floor for each pane. The nominal 120 px of floors fits. Scroll layout allocates the preferred 180 px and at least 60 px for the new pane, reporting overflow. Admission checks only each rectangle's dimensions, so the split commits while the new pane starts outside the supplied slot. A strict split should refuse when the layout cannot fit the panes in that slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: actual placement check ignores layout overflow
- confidence: sure

## Strict grid splits reject panes that fit unequal tracks
- where: src/split-fit.ts:124 (gridShortfall)
- scenario: Split a pane with a 150 px minimum width into a 240 px wide two-column grid with tracks.cols [160, 80] and a 60 px floor for new panes. Grid gives the original and new pane 160 and 80 px respectively. The equal-cell estimate demands 300 px before the actual layout can run, so a split that fits throws NoSpaceError.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: uniform-track precheck applied to explicit tracks
- confidence: sure

## Strict grid splits accept explicit tracks that extend beyond the slot
- where: src/split.ts:532 (assertSplitFits)
- scenario: Split into two columns with tracks.cols [120, 120] in a 180 px slot and a 60 px floor for each pane. The uniform estimate needs 120 px, then the rectangle check sees two 120 px panes. The second pane extends 60 px outside the slot and layout reports overflow, but the split commits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid placement check ignores actual track overflow
- confidence: sure

## Strict nested-column reconfiguration skips retained panes' actual geometry
- where: src/split.ts:493 (assertSplitFits)
- scenario: Reconfigure a 300×150 root with one retained pane into a 2×2 nested-column split, with crossAlign center and a 20×20 floor for new panes. Give the retained pane aspect 4 and a minimum height of 60. The three outer children receive 100 px each, so strip draws the retained pane 25 px high. The 150 px nominal cross-axis budget passes and admission checks the new columns only, so the split commits below the retained pane's floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer placement validation only visits new column groups
- confidence: sure

## Strict splits omit collapsed extents from their trial layout
- where: src/split.ts:395 (proposedPane)
- scenario: In a vertical parent, wrap an empty child container in a horizontal strict split with a width floor of 80 px per pane and a current width of 220 px. Configure the store's collapsePolicy to hold that child at 24 px. The trial lays it out as an ordinary pane and passes. It stays empty after the move and the real child projection gives it 24 px, below the strict floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strict projection omits the store's collapse policy
- confidence: sure

## A transaction-begin listener can invalidate split validation and leave a partial split
- where: src/split.ts:634 (splitNode)
- scenario: A matching-axis strip split asks to mint panes b and c. A synchronous transaction.begin listener registers c when the split starts. Initial validation already passed, and applyFlatten registers b before the registration of c throws DuplicateNodeError. The failure leaves b mounted in the strip and can also leave the target's strict floor raised. The operation should reject the conflict before applying any split mutations.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transaction begin runs observers between validation and mutation
- confidence: sure

<!-- The frozen commit has no src/snapshot.ts. It had already moved into src/snapshot/. -->

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 7 findings, files read: 3 -->
