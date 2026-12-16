## A split wrapper loses the effective aspect ratio of a turned pane
- where: src/split-fit.ts:34 (replacementSizingHints)
- scenario: In a horizontal strip with crossAlign set to center, a pane with a 200 by 100 preferred box, aspect 2 and a 90-degree turn occupies a 100 by 200 footprint when room permits. Split it vertically and the unrotated wrapper carries a 100 by 200 preferred size but still has aspect 2. The parent derives a 50px cross extent from a 100px main extent, shrinking the slot instead of carrying over its 200px cross extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rotating the preferred box while copying the original aspect
- confidence: sure

## Strict wrap checks collapse against the old parent instead of the new group
- where: src/split.ts:608 (assertSplitFits)
- scenario: Give an empty pane a 100px minimum width and a collapse policy that returns extent zero only under its current parent. Strict-split it horizontally into a 150px slot under a new group, with a 100px minimum on the new pane. Admission still collapses the original to zero and accepts. After the move the policy leaves it open, so the two 100px floors cannot fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: defaulting the collapse query to live membership in a prospective wrap
- confidence: sure

## Wrapping the implicitly active stack tab activates its neighbor
- where: src/split.ts:885 (selectedSlot)
- scenario: In a stack with visible tabs A and B in that order, fallback next, and no explicit activeId, A is displayed. Split A. selectedSlot misses it, moving A out triggers fallback to B, and putting the new group back at A's index leaves B active. The group should inherit A's displayed slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checking the configured tab instead of the effective tab
- confidence: sure

## A refused wrap can change which tab is selected
- where: src/split.ts:820 (applyWrap)
- scenario: In an already populated stack with show dropped and activeId A, split A and have a synchronous node.registered listener update A's minSize when the wrapper appears. Choose the new floor so the second strict check refuses. Provisional registration has already selected the wrapper. Cleanup deletes it but with no fallback configured leaves activeId pointing at its deleted ID, so a different first tab can become visible even though the split threw.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: activating the provisional wrapper before admission succeeds
- confidence: sure

## The strict wrap recheck ignores config written to the registered wrapper
- where: src/split.ts:830 (applyWrap)
- scenario: A node.registered listener sets maxItems to 1 on the newly registered strip wrapper via updateContainerConfig. A strict two-pane split with plenty of pixel space succeeds because the recheck reads input.config again. The committed wrapper reads its live maxItems and withholds one pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rechecking original options after registration observers can change the live options
- confidence: sure

## Two-axis strict root splits refuse an existing pane that is intentionally collapsed to zero
- where: src/split.ts:511 (columnsPlacementShortfall)
- scenario: Reconfigure a root with direction both while it retains a visible, empty group whose minSize.w is 40px and whose collapse policy returns zero. Even in a large viewport the split throws because the retained group draws at zero width. The same retained pane is exempted from the floor check on a one-axis strict split, and the outer strip intentionally gives it no space.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bypassing the zero-collapse exemption for the outer column layout
- confidence: sure

## Strict admission checks a floating pane at the size that docking will replace
- where: src/split.ts:389 (proposedPane)
- scenario: Float a pane whose preferred width was 250px at a width of 120px in a desktop with its layout attached. Split that pane horizontally with overflowMode unplaced and strict size 120 by 200, using a new pane with no minimum. Admission uses 120px and places both panes. Moving the original into the wrapper restores its 250px docked preference, making it the oversized first pane and leaving the new pane unplaced.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: using pre-dock sizing hints in the proposed layout
- confidence: sure

## Strict two-axis wrap budgets space for a column that will collapse
- where: src/split.ts:496 (columnsPlacementShortfall)
- scenario: With collapse() enabled, split a hidden pane using direction both and into [2, 1]. In a 200px slot with a 150px minimum for the new pane, the proposal gives each column 100px and refuses. The committed first column would contain only the hidden original, so it would collapse to zero and the second column could use all 200px.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projecting new column groups as bare layout items without their child visibility
- confidence: sure

## The documented split count disagrees with the count required for a populated root
- where: src/split-types.ts:28 (SplitInput)
- scenario: A host with a root containing two children wants three total children and follows the declared into and newIds descriptions. Passing into 3 with one new ID throws; passing two new IDs succeeds and produces four children. Root reconfiguration preserves the existing children and appends into minus one, so the documented total gives the wrong input for this supported mode.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documenting a per-operation pane count as the final child count
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
<!-- done: 9 findings, files read: 4 -->
