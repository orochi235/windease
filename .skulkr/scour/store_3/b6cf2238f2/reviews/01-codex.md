## Stacking onto an unpinned grid child discards the cell the stack inherits
- where: src/store/wrap.ts:170 (stackNodes)
- scenario: Stack a second panel onto an unpinned grid child with placement.cell at column 2, row 1. The wrapper copies that cell on registration, then the wrapper reorder clears it. The grid auto-places the stack instead of reserving the target's cell. The pinned stack path and the split path both preserve the cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper reorder clears inherited cell
- confidence: sure

## Splitting a zoomed pane can throw after the split has already happened
- where: src/store/wrap.ts:254 (splitInto)
- scenario: A nested autoUnsplit strip contains exactly two children and its zoom names the onto-child. Split one child onto the other. The new wrapper temporarily becomes the third child, then moving both panes into it leaves the wrapper as the sole child and dissolves the old strip. The final zoom update addresses the deleted strip and throws after the moves. The active-tab update has the same failure when the dissolved parent is a stack.
- evidence: read
- severity: high
- fix:
- size: function
- cause: configuration writes use the pre-move parent after coalescing
- confidence: sure

## Stacking into an existing stack can dissolve that destination and throw after the move
- where: src/store/wrap.ts:108 (stackNodes)
- scenario: A nested autoUnsplit stack has one tab T. T is an autoPrune container with one autoPrune child U, and U contains only panel A. Stack A onto T. The guard checks only a source directly inside T. Moving A into the stack prunes U and then T, which causes the stack to dissolve and lift A into its parent. Updating activeId on the deleted stack then throws, leaving the completed move and deletions in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: destination coalescing check handles only one pruning level
- confidence: sure

## Wrapping a zoomed pane can silently exit zoom
- where: src/store/wrap.ts:175 (stackNodes), src/store/wrap.ts:222 (splitInto)
- scenario: Stack a panel onto the zoomed pane of a strip with another surviving sibling. The strip still names the old pane, now nested in the new stack, so it shows its other children again. The split operation preserves zoom on a strip but makes the same mistake when splitting a zoomed tab in a stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement wrapper does not inherit the parent's zoom reference on both paths
- confidence: sure

## A registration observer can leave an empty wrapper after a stack or split fails
- where: src/store/wrap.ts:169 (stackNodes), src/store/wrap.ts:240 (splitInto)
- scenario: A host applies its group permissions in a node.registered listener and sets arrange on each new group. Wrapping two unlocked panes registers and shows the wrapper, then setAutoUnsplit throws LockedError against the newly locked wrapper. Both panes keep their old parents and the empty visible group remains, changing the layout after the rejected call.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated wrapper is exposed before its required setup completes
- confidence: sure

## A forced start-edge split can be rejected for a dissolve its parent lock would block
- where: src/store/wrap.ts:300 (wrapKeepsTarget)
- scenario: An arrange-locked strip holds an autoUnsplit group with exactly two children. Call splitInto on one child onto the group with edge: 'start' and force: true. The source would move first, while the group still sits under the locked strip, so automatic unsplit would honor the strip's arrange lock and leave the group available for the second move. Preflight predicts that the group will dissolve and rejects the otherwise valid forced split.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coalescing prediction ignores the parent arrange guard
- confidence: sure

## The first animation frame can resize an upright pane before the angle changes
- where: src/store/turn.ts:59 (tick)
- scenario: In a strip with crossAlign: 'center', a card with preferredSize 86 by 120 and no turn fills a 200px cross axis. Start a 90-degree turn and tick once with the default easing. Progress and rotation are still zero, but the tick writes an explicit turn of 0. crossOf treats this as a declared shape and immediately shrinks the card to at most 120px and centers it, even though the very first frame is supposed to start from the card's current pose.
- evidence: read
- severity: low
- fix: src/layout/strip/shape.ts
- size: design
- cause: implicit upright and declared zero-angle layouts have different footprints
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 7 findings, files read: 3 -->
