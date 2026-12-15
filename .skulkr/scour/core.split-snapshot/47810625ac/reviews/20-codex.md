## Wrapping a turned pane applies its rotation twice
- where: src/split.ts:779 (applyWrap)
- scenario: In a horizontal strip, give a pane a preferred size of 120×80 and a 90° turn, then split it vertically. The outer strip rotates the new wrapper by 90° and the inner strip rotates the original pane by another 90°. The new sibling also inherits the wrapper's screen rotation. The original pane should retain its own turn and the new group should use the outer footprint without rotating the subtree.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: design
- cause: copying a drawing transform to the wrapper as a sizing hint
- confidence: sure

## Unsplit overwrites zoom selected by a move listener
- where: src/split.ts:993 (unsplitNode)
- scenario: Zoom a strip onto a group with one child, then unsplit it. A node.moved listener responding to the child sets the strip's zoom to another sibling. Unsplit still writes the survivor's ID from its captured selection and the sibling remains hidden. The listener's newer selection should win, as it does during wrap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replaying captured selection after synchronous move events
- confidence: sure

## A strict split can persist a minimum greater than a hidden pane's maximum
- where: src/split.ts:570 (assertSplitFits)
- scenario: Hide a pane with maxSize.w of 80 and wrap it with a strict minimum width of 100 in a slot large enough for the new pane. Admission skips checkedFloor for the hidden pane, then split persists minSize.w of 100 on it. Showing it again exposes incompatible bounds that the same call would reject while it was visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: filtering by visibility before validating a persisted hint change
- confidence: sure

## Unsplit carries an inner sticky setting into a nonsticky outer slot
- where: src/split.ts:986 (unsplitNode)
- scenario: Wrap an ordinary pane in a scrolling strip, then set the pane's inner placement to sticky in its new group. Remove the other child and unsplit. The survivor is now sticky in the outer strip because the slot-restoration patch only clears size, share, span and page when the wrapper lacks those keys. It should inherit the wrapper's nonsticky slot, just as it inherits the wrapper's default size and page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: incomplete reset of parent-relative placement keys
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 4 findings, files read: 3 -->
