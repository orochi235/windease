## Blue never enters the moving belt's drop track in a narrow preview
- where: src/react/stories/RestingPointer.stories.tsx:85 (MovingTargets)
- scenario: Open the story in a 250px-wide preview and leave Run the belt checked. The track shrinks to the preview and clips the belt, but the belt travels only 360px. Blue starts 628px from the track's left edge, so even at the end of the swing its left edge is at 268px. The story promises that each bin passes under the pointer, but Blue is never available to drop into at that width.
- evidence: read
- severity: low
- fix: src/react/stories/resting-pointer.css
- size: function
- cause: fixed animation travel inside a responsive track
- confidence: sure

## Switch tab can leave the same pane visible after the selected tab leaves
- where: src/react/stories/Showing.stories.tsx:146 (StackPagesAndDock)
- scenario: Drag tab-one from the stack into the dock, then drag card-a from the board into the stack after tab-two. The stack falls back to displaying tab-two while its config still names tab-one. Switch tab picks tab-two because its ID differs from the stale configured ID and sets it active again. The first click should show card-a.
- evidence: read
- severity: low
- fix:
- size: function
- cause: switch compares configured ID instead of the displayed tab
- confidence: sure

## The whole-row checkbox promises room that wrapped splits never use
- where: src/react/stories/SplitOperation.stories.tsx:262 (SplitAndUnsplit)
- scenario: On a fresh board, turn on the 120px floor and click split x. Narrow the last pane to about 180px with the gutter, then check “take room from the whole row” and click split both or split grid. The root has more than the 240px required for two columns, but the wrapped operation checks only the 180px target slot and refuses. The checkbox applies only to a same-axis split that adds siblings directly to the row, and the interface should say so.
- evidence: read
- severity: low
- fix:
- size: line
- cause: checkbox label omits the operation's applicability
- confidence: sure

## Unsplit can move a pane completely outside the visible board
- where: src/react/stories/SplitOperation.stories.tsx:173 (SplitAndUnsplit)
- scenario: Enable the 120px floor, split both, then dissolve the outer group and its two columns with unsplit. Working from left to right, drag the first three panes' right gutters left until those panes reach their 120px floors. This leaves more than 300px for the last pane. Split grid, then unsplit the resulting grid. The horizontal root now has seven panes with 120px floors and six 6px gaps, which need at least 876px. The fixed 720px board clips the trailing pane entirely, and the toolbar reports success. Dissolving the grid should leave its surviving panes reachable or refuse the operation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unsplit dissolves groups without accounting for overflow in the clipped board
- confidence: likely

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/RestingPointer.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/Showing.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 4 findings, files read: 9 -->
