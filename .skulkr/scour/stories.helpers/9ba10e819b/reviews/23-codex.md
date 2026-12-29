## Switch tab leaves later tabs unreachable through the story’s tab control
- where: src/react/stories/Showing.stories.tsx:150 (StackPagesAndDock)
- scenario: Drag a board card into the stack so it has three children. Starting with the first tab selected, repeatedly press Switch tab. The handler always picks the first child other than the configured active child, so it alternates between the first two children and never cycles to the third. The story has no individual tab buttons, and its arrow navigation deliberately skips inactive tabs.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: first nonactive child instead of cyclic successor
- confidence: sure

## The split story lets panes shrink below the size of their only visible content
- where: src/react/stories/SplitOperation.stories.tsx:27 (SplitAndUnsplit)
- scenario: With the higher floor unchecked, split horizontally and drag the seam until a pane reaches its 24px minimum. The pane title has 20px of horizontal padding alone and cannot fit even the initial two-character labels in the remaining space. The panel clips its contents, so the pane is reduced to a mostly blank sliver despite the story using this floor to keep split panes visible.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: minimum extent smaller than title chrome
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

<!-- done: 2 findings, files read: 9 -->
