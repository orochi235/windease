## All three Recursive Zones controls leave the rendered tree unchanged
- where: src/react/stories/RecursiveZones.stories.tsx:129 (Trays)
- scenario: Open Trays and turn off Show Second Tray, raise the column count from 2 to 3, or change the item count from 3 to 4 → the story builds a fresh Store, but the mounted Provider retains its original Store, so Tray 2, the old grid and the original three items remain on screen.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: replacing the store prop on a provider that captures its initial store
- confidence: sure

## Repel's gap readout can disagree with the gap used to place windows
- where: src/react/stories/Repel.stories.tsx:160 (RepelZone)
- scenario: Enter -2 in Ladle's numeric Gap control and add two windows at Center → the hint says the windows keep -2px apart, while the strategy substitutes its default 8px, separating the 72px-tall windows by 80px between origins. The control and hint should reflect a valid, effective gap.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: unconstrained gap control and raw-argument readout
- confidence: likely

## Unsplit leaves the column groups from a two-axis split unreachable
- where: src/react/stories/SplitOperation.stories.tsx:112 (splitBoth)
- scenario: Start with one panel, click split both, then click unsplit twice → the first click dissolves the outer group and promotes its two vertical column groups into the root. The second click does nothing, even though two groups remain and each can be dissolved with store.unsplit. The story should make those groups available to the Unsplit control.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: only the outer group ID is tracked for a two-axis split
- confidence: sure

## Stack's Gap and Padding controls leave the rendered layout unchanged
- where: src/react/stories/Stack.stories.tsx:60 (Stack)
- scenario: Slide Gap from 8px to 24px or Padding from 8px to 24px → the story seeds a fresh Store with the new value, but its mounted Provider retains the first Store, so the spacing stays at 8px.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: replacing the store prop on a provider that captures its initial store
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 4 findings, files read: 7 -->
