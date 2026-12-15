## Every docked tab claims to control the currently selected tab's panel
- where: src/react/stories/TearOut.stories.tsx:130 (Tab)
- scenario: Open the story with Layers selected → Channels and Paths advertise the same aria-controls ID as Layers, which resolves to the panel labelled by Layers. Selecting Channels silently changes what that ID refers to for all three tabs. Each mounted tabpanel should have a stable association with its own tab.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one panel ID shared across all tabs
- confidence: sure

## The flood control cannot reveal all 24 panels in one wave while throttling is on
- where: src/react/stories/Throttling.stories.tsx:454 (ColdStartFlood.argTypes)
- scenario: Leave throttling on, set staggerBatch to its maximum of 24, set staggerMs to 400, and click Register 24 panels → the readout shows 23/24 until the second wave. The first wave spends one of its 24 slots publishing the dirty parent record alongside the first panel, so the control never reaches the one-wave case described in the story source.
- evidence: read
- severity: low
- fix:
- size: line
- cause: batch limit counts panels but omits the parent record
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 2 findings, files read: 4 -->
