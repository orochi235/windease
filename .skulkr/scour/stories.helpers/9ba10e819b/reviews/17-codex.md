## Restoring Outline from the keyboard focuses the Sidebar seam
- where: src/react/stories/SeamBury.stories.tsx:208 (HiddenPanes)
- scenario: In Hide on Overshoot, push the Editor–Outline seam right past Outline's floor and hide Outline. Focus Show Outline and press Enter. Outline returns, but focus goes to the Sidebar–Editor seam, so the next arrow key resizes the wrong pair. Focus should return to the Editor–Outline seam.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: seam IDs name the leading pane, so the last pane has no seam with its own ID
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 1 findings, files read: 7 -->
