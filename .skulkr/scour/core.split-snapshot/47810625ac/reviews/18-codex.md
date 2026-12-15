## Dissolving the active group overwrites a tab selection made during the move
- where: src/split.ts:993 (unsplitNode)
- scenario: In a stack with active group G, sole surviving child A, and another visible tab B, a node.moved listener selects B when A reaches the stack. unsplit replays the activeId captured for G before the move and ends with A selected. B should stay selected, as it does when the analogous listener runs during split wrap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pre-move selection replayed after synchronous observers
- confidence: sure

## A survivor carries inner sticky placement into the restored outer slot
- where: src/split.ts:986 (unsplitNode)
- scenario: Split a non-sticky pane in a horizontal scroll strip into a vertical scroll strip, enable sticky on the original pane inside the wrapper, remove the new sibling, and unsplit. The restored pane sticks in the horizontal strip because the reset omits sticky. The wrapper's original outer placement had no sticky setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete replacement of parent-relative placement
- confidence: sure

## Strict strip splits can accept a slot shorter than the cross-axis padding
- where: src/split.ts:450 (strictStripShortfall)
- scenario: Split a visible pane horizontally inside a 200×20 slot with padding 15 and no minimum heights. Strip returns both panes at y=15 with zero height and no main-axis overflow. The strict check accepts them because their rectangles fit and never checks the cross-axis padding budget. The documented strict budget requires 30px of vertical padding and should refuse the split.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: nominal padding checked only after a placement failure
- confidence: sure

## Strict split can write a minimum above the hidden target’s maximum
- where: src/split.ts:567 (assertSplitFits)
- scenario: Hide a pane with a 100px maximum width, then wrap it with a strict minimum width of 120px in a slot large enough for the new pane. Admission excludes the hidden target, but splitNode still sets its minimum to 120px. Showing it again exposes incompatible bounds. The same request against the visible pane is refused before mutation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: admission checks visible targets while mutation also raises hidden targets’ floors
- confidence: sure

## An axis override can reverse the requested split only in wrap and reconfigure modes
- where: src/split.ts:152 (stripConfig)
- scenario: Reuse a vertical strip config containing axis 'y' in a split request with direction 'x'. The call creates a y strip when the pane needs a wrapper, but creates x siblings when the pane already has an x strip parent. The split design maps direction directly to the resulting axis, and the two modes should agree on which axis the request splits.
- evidence: read
- severity: low
- fix: src/split-types.ts
- size: line
- cause: config spread overrides the structural direction
- confidence: sure

<!-- src/snapshot.ts does not exist at the frozen commit. -->

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 5 findings, files read: 3 -->
