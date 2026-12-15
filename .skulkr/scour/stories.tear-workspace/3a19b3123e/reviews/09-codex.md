## Inactive tear-out tabs all claim to control the active tab's panel
- where: src/react/stories/TearOut.stories.tsx:148 (PanelStack)
- scenario: With Layers selected, Channels and Paths both have aria-controls pointing to the Layers tabpanel. Assistive technology gets the wrong control relationship for either inactive tab. The relationship should identify the corresponding tab's panel.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: one shared panel ID assigned to every tab
- confidence: sure

## Bounce attributes the entire pending episode's duration to the final transition
- where: src/react/stories/Throttling.stories.tsx:114 (resolveRows)
- scenario: With the default 150 ms dwell, the first Bounce logs its final visible transition about 80 ms after the first transition. The final row says it was held about 230 ms because heldMs starts at the first dirty mark. The caption says this is how long that row was held, which is about 150 ms.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: episode duration labeled as transition duration
- confidence: sure

## Bounce shows a getPending call that requires a node ID
- where: src/react/stories/Throttling.stories.tsx:237 (BounceDemo)
- scenario: A reader copies the caption's store.getPending() call to inspect the passthrough store and gets a TypeScript missing-argument error. The example should pass the panel's ID as the countdown does.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: required node ID omitted in example
- confidence: sure

## The largest flood batch still leaves one panel for the second wave
- where: src/react/stories/Throttling.stories.tsx:454 (ColdStartFlood.argTypes)
- scenario: Set staggerBatch to its maximum of 24 and click Register 24 panels. The publisher counts the linked zone record with the first child, so the first wave publishes 23 visible panels and the zone. The final panel appears after staggerMs, despite the example's description that a large batch reveals all panels at once.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: batch range counts panels while publisher counts records
- confidence: sure

## Dish Rack artwork stops above the motif's ground line
- where: src/react/stories/board-art.ts:31 (MOTIFS.rack)
- scenario: A generated card such as Belgian Dish Rack uses the rack motif. Its lowest edge is at y=96, leaving a four-unit gap above the documented y=100 baseline. The rack appears lifted relative to grounded motifs such as ladder even though both are drawn against the same baseline.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: rack base ends short of the shared baseline
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 5 findings, files read: 4 -->
