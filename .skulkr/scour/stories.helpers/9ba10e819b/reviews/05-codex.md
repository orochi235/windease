## Repel clips windows that its Add button successfully creates
- where: src/react/stories/Repel.stories.tsx:88 (RepelZone)
- scenario: With the default gap and unbounded drift, select Top Left and add two windows. The second is placed at y = 12 - 72 - 8 = -68 because the equally near upper and lower positions tie and the upper one wins. The clipped stage shows only 4px of the second window and hides its label. The story should expose the displaced window so the user can see where it went.
- evidence: read
- severity: medium
- fix: src/react/stories/repel.css
- size: function
- cause: clipped stage around unbounded placements
- confidence: sure

## Scroll-aware navigation shows the same arrow behavior with the checkbox off
- where: src/react/stories/Scrolling.stories.tsx:197 (ScrollAwareNavigation)
- scenario: Scroll down, click Pane 6, and arrow up or down with reporting enabled, then repeat with reporting disabled. The external scroller moves the container's measured origin in both cases. Geometry publication already accounts for that measured movement, and there are no sticky panes or independently scrolling siblings to change the directional comparison. The same pane wins in both modes, despite the story promising a different caret destination.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measured origin already includes ancestor scrolling
- confidence: sure

## Grid overflow story overstates the squeezed row height
- where: src/react/stories/Scrolling.stories.tsx:426 (GridOverflowModes)
- scenario: Open the default squeeze mode. Four equal rows share 284px minus 16px of padding and 24px of gaps, so each is 61px. The explanatory text says 65px.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted outer padding
- confidence: sure

## Split controls lose the group that Unsplit should dissolve
- where: src/react/stories/SplitOperation.stories.tsx:107 (SplitAndUnsplit)
- scenario: With strict mode off, click split y twice and then unsplit. The first split creates g1. The second adds a sibling inside g1 and never creates its requested g2, yet the handler replaces lastGroup with g2. Unsplit silently does nothing even though g1 still exists. The inverse omission occurs after split y followed by split x, which does create an inner group but leaves Unsplit pointing to the outer group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group tracking ignores split mode and direction
- confidence: sure

## Unsplit leaves a refusal message for the old pane geometry
- where: src/react/stories/SplitOperation.stories.tsx:139 (SplitAndUnsplit)
- scenario: Enable strict mode, click split y twice, and then click unsplit. The second split reports that two 120px floors cannot fit in the approximately 220px slot. Unsplit successfully makes the two panes side by side at full height, yet the old no-space message stays in the live status region and describes a height constraint that no longer applies.
- evidence: read
- severity: low
- fix:
- size: line
- cause: topology change leaves stale refusal state
- confidence: sure

## Stack labels still give the requested heights after the controls squeeze the panes
- where: src/react/stories/Stack.stories.tsx:40 (Stack)
- scenario: Set both gap and padding to 32. The three vertical panes ask for a combined 420px but have only 372px after padding and gaps. Strip squeezes them to about 71px, 124px and 177px while the labels still read h=80px, h=140px and h=200px. The labels should identify those values as preferred heights or show the rendered sizes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preferred size presented as actual height
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 6 findings, files read: 7 -->
