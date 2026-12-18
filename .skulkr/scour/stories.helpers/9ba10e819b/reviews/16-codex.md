## Showing Outline returns focus to the Sidebar seam
- where: src/react/stories/SeamBury.stories.tsx:207 (HiddenPanes)
- scenario: With all three panes shown, use the keyboard on the seam between Editor and Outline to bury Outline, then activate Show Outline with the keyboard → focus goes to the seam between Sidebar and Editor. It should return to the Editor–Outline seam that controls the restored pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: seam IDs name the leading pane, but lookup assumes the restored pane leads its seam and otherwise focuses the first separator
- confidence: sure

## Strict split measures space that the replacement group's border consumes
- where: src/react/stories/SplitOperation.stories.tsx:29 (strictFor)
- scenario: Split x, resize the right pane to 120px wide, enable strict, and split y → the strict check sees a 120px-wide pane and allows the split, but the two resulting panes are 118px wide. The new nested Container uses the same outer width and its 1px border on each side takes 2px out of the measured layout width. The story promises to refuse a split that produces panes under 120px.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strict checks the leaf's outer box while wrapped layout runs in the bordered group's content box
- confidence: sure

## Files read
src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx
<!-- done: 2 findings, files read: 7 -->
