## Restoring a pane in the turned frame can move keyboard focus offscreen
- where: src/react/stories/SeamBury.stories.tsx:210 (HiddenPanes)
- scenario: Turn the frame, hide Sidebar, then Tab to Show Sidebar and press Enter in a viewport shorter than the turned frame. The restore button sits below the roughly 800px-tall frame while the Sidebar seam sits near its top. The callback focuses the seam with preventScroll, so the button vanishes and keyboard focus lands above the viewport. The restored control should be brought into view.
- evidence: read
- severity: low
- fix:
- size: line
- cause: suppressing scroll on the final focus transfer
- confidence: sure

## Restoring Outline focuses the Sidebar seam
- where: src/react/stories/SeamBury.stories.tsx:208 (HiddenPanes)
- scenario: Push the seam between Editor and Outline right to bury Outline, then keyboard-activate Show Outline. Strip names seams after the leading pane, so no resize-x-hide-outline seam exists. The first-separator fallback focuses the seam between Sidebar and Editor even though the restored Outline is beside resize-x-hide-editor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: looking up only a restored pane's trailing seam
- confidence: sure

## Split x can add a pane with zero width after resizing
- where: src/react/stories/SplitOperation.stories.tsx:104 (splitX)
- scenario: Click split x once, then drag the gutter almost to the right edge, leaving the last pane about 4px wide. With strict unchecked, click split x again. The matching-axis split inserts into the root and retains the first pane's fixed width. The new 6px gap consumes more than the 4px left over, so squeeze assigns the remainder to the fixed pane and both trailing panes receive zero width. A split reported as successful should leave a visible new pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reusing fixed-width budgets for a flat split
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 3 findings, files read: 7 -->
