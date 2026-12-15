## Wrapping the only child of an autoUnsplit group dissolves its parent
- where: src/split.ts:296 (moveIntoSplit)
- scenario: Create a nested y-axis strip with autoUnsplit and one child, then split that child along x. The split registers the wrapper beside the child and moves the child into it. Departure settlement sees the wrapper as the sole remaining child, dissolves the existing strip, and lifts the wrapper into the grandparent. The split should replace the child in the existing strip and keep that strip and its slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement move omits the source-parent retention flag
- confidence: sure

## A sole survivor carries inner placement into an outer slot that never had it
- where: src/split.ts:986 (unsplitNode)
- scenario: Split the normal-layer pane of a desktop, remove its newly created sibling, then give the survivor `placement.layer: 'top'` inside the split group. Unsplit lifts the survivor into the desktop and it now draws above the desktop's normal siblings. Its outer slot had no layer key. The placement merge clears only size, share, span and page, so layer and other inner keys without an outer counterpart survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: partial reset before restoring the original outer placement
- confidence: sure

## A split wrapper forgets the dragged position of a floating pane
- where: src/split.ts:789 (applyWrap)
- scenario: Drag a floating pane with a preferred size to a free position, then call split on it. The wrapper inherits the pane's floating placement flag and preferred size, but the floating strategy saved the position under the original pane ID in container state. The wrapper has a different ID and appears at the default corner. The split should keep the floating slot where the user left it.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: design
- cause: slot replacement transfers membership placement without transferring ID-keyed layout state
- confidence: sure

## Unsplitting a pinned group routes its children around its own soon-to-be-vacant pin
- where: src/split.ts:971 (unsplitNode)
- scenario: Start with outer order [group, A, P, B], with group pinned at 0 and P pinned at 2. Dissolve group with children C and D. The batch move sees both pins and uses the first contiguous free run at 3 and 4. After removal and pin settlement the order is [A, C, P, D, B]. The two children could occupy [C, D, P, A, B], taking the group's old slot while keeping P at 2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: routing uses the wrapper's pin before the wrapper is removed
- confidence: sure

## Unsplit overwrites a tab selection made by a move listener
- where: src/split.ts:993 (unsplitNode)
- scenario: In a stack with the group selected and another tab B, listen for the sole survivor's `node.moved` event and select B with `setActiveChild`. Use the default arrival behavior so the move itself leaves B selected. After removing the group, unsplit writes the survivor into `activeId` using the selection captured before the move. The listener's newer choice should survive, as it does when split hands off the selected slot before the departure.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection handoff replays a stale selector after synchronous listeners run
- confidence: sure

<!-- src/snapshot.ts is absent from the frozen commit d9cc7fb22c72968b1c78fb8adb2e761beb55816d. -->

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts

<!-- done: 5 findings, files read: 3 -->
