## Repel reports a negative gap while laying out with the default gap
- where: src/react/stories/Repel.stories.tsx:104 (RepelZone)
- scenario: Enter -1 in the numeric gap control, then add two windows at Center. The explanation promises -1px of clearance, while repelStrategy rejects the negative gap and uses its default. The control and explanation should describe the gap actually applied.
- evidence: read
- severity: low
- size: function
- cause: unvalidated control value used as the displayed gap
- confidence: sure

## Guide embeds of Trays start with empty trays
- where: src/react/stories/RecursiveZones.stories.tsx:25 (Trays)
- scenario: Open the Nesting and recursion or The capabilities in full guide. Each renders <Trays /> directly, so the Ladle story metadata supplies no props. The loop compares its index with undefined and creates no Item panes, and the undefined second-tray flag creates Solo. The embedded example should show the two populated recursive panels the story demonstrates.
- evidence: read
- severity: medium
- size: line
- cause: defaults exist only in Ladle story metadata
- confidence: sure

## The stackStrategy guide demo shows all panes at once
- where: src/react/stories/Stack.stories.tsx:10 (STRATEGIES)
- scenario: Open the stackStrategy guide. Its embedded Stack registers stripStrategy under the stack key and renders all three panes vertically, while the guide promises one active pane and withholds the others. The demo should use stackStrategy and let the reader switch active panes.
- evidence: read
- severity: medium
- size: design
- cause: legacy vertical strip bound to the stack strategy ID
- confidence: sure

## The automatic unsplit guide demo cannot trigger automatic unsplitting
- where: src/react/stories/SplitOperation.stories.tsx:136 (SplitAndUnsplit)
- scenario: Follow the Unsplitting a group left with one pane guide to its embedded SplitAndUnsplit. After split y, the only way to remove the wrapper is the unsplit button, which manually dissolves the group while preserving both panes. The demo has no way to enable autoUnsplit and remove one pane to observe the remaining pane promoted automatically.
- evidence: read
- severity: medium
- fix: src/guide/04-06-auto-unsplit.stories.mdx
- size: design
- cause: automatic transition illustrated with a manual group-dissolve demo
- confidence: sure

## Trays controls can make the item labels clip
- where: src/react/stories/RecursiveZones.stories.tsx:152 (Trays.argTypes)
- scenario: Set cols to 1 and trayChildren to 6. The two outer panels share the 480px height in two rows, giving each 222px before its own title and borders. Tray 1 then divides the remaining height after its padding and five gaps into six panes of about 24px each. The inner title boxes require about 30px and the panels hide overflow, so the layout clips the item chrome at valid control settings.
- evidence: read
- severity: low
- size: function
- cause: fixed tray height and no minimum space for item chrome
- confidence: likely

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 5 findings, files read: 7 -->
