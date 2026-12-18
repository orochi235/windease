## Restoring Outline sends keyboard focus to the unrelated Sidebar seam
- where: src/react/stories/SeamBury.stories.tsx:207 (HiddenPanes)
- scenario: With all three panes visible, push the Editor–Outline seam right past Outline's floor and release. Tab to Show Outline and activate it. Once Outline is restored, the focus lookup asks for its trailing seam, which cannot exist because Outline is last. The fallback focuses the first separator, between Sidebar and Editor. The next arrow key resizes those panes instead of controlling the restored Outline at the Editor–Outline separator.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus lookup assumes a restored pane owns a trailing seam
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
