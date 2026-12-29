## The moving belt never exposes the Blue bin in a narrow story pane
- where: src/react/stories/RestingPointer.stories.tsx:84 (MovingTargets)
- scenario: Open the story with a 260px-wide content pane. The track shrinks to 260px and clips its contents, but Blue starts at x=628px and the belt travels only 360px. Blue stays at x=268px or farther right throughout the animation, so it never becomes a visible drop target. The moving-target fixture should bring each of its bins into the track.
- evidence: read
- severity: low
- fix: src/react/stories/resting-pointer.css
- size: line
- cause: fixed belt travel inside a shrinking clip
- confidence: sure

## Switch tab can select the tab that is already displayed
- where: src/react/stories/Showing.stories.tsx:146 (nextTab)
- scenario: Drag tab-one to the dock, then drag card-a from the board into the tabs group. The stack still stores tab-one as activeId, but it displays tab-two because the named tab left. Switch tab selects tab-two again on the first click despite card-a being available. It should switch from the displayed tab to card-a immediately.
- evidence: read
- severity: medium
- fix: src/react/stories/Showing.stories.tsx
- size: function
- cause: saved active ID used in place of resolved selection
- confidence: sure

## The whole-row control offers a sizing mode that wrapping splits ignore
- where: src/react/stories/SplitOperation.stories.tsx:258 (SplitAndUnsplit)
- scenario: Leave the default 24px floor on and click split x three times to make four panes in the 720px root. Enable the 120px floor and “take room from the whole row,” then click split grid. The target is about 176px wide and the request is refused because the grid checks only that slot. The enabled control implies the split can use the rest of the row, but rowSize applies only to an in-place same-axis split. The control should identify which operations it affects.
- evidence: read
- severity: low
- fix: src/react/stories/SplitOperation.stories.tsx
- size: line
- cause: control label omits the flatten-only scope
- confidence: sure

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

<!-- done: 3 findings, files read: 9 -->
