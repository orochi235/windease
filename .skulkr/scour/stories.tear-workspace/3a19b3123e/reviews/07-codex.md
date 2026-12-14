## Tear-out tabs have no accessible relationship to their content
- where: src/react/stories/TearOut.stories.tsx:112 (Tab)
- scenario: A screen reader user selects Channels with ArrowRight. The focused element announces a selected tab, but the rendered Channels body is a generic div with no tabpanel role or accessible association to that tab. The widget should expose the selected tab's named panel and identify it as the tab's controlled content.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: missing tab and tabpanel semantics
- confidence: sure

## Reset can disappear into a second flood without clearing the visible grid
- where: src/react/stories/Throttling.stories.tsx:371 (FloodDemo)
- scenario: Set the batch to 1 and the wave interval to 400ms, register 24 panels, and let a few appear. Click Reset and then Register 24 panels before the next wave. The new flood reuses the same IDs, so already visible panels can stay visible throughout and the replay starts partway through instead of at 0/24.
- evidence: read
- severity: medium
- fix: src/react/stories/Throttling.stories.tsx
- size: line
- cause: reset leaves pending removals that merge with re-registration of the same IDs
- confidence: sure

## Leaving the flood story leaves the old store publishing waves
- where: src/react/stories/Throttling.stories.tsx:347 (FloodDemo)
- scenario: Set the batch to 1 and the wave interval to 400ms, register 24 panels, then change a throttle control or navigate away. The old store keeps its scheduled publisher timer and can continue applying and scheduling waves for about nine seconds after its UI is gone. Tearing down the demo should stop work on its old store.
- evidence: read
- severity: low
- fix: src/react/stories/Throttling.stories.tsx
- size: function
- cause: the demo never drains the old store's pending publisher on teardown
- confidence: sure

## A longer qualifier can replace the artwork for the card's main noun
- where: src/react/stories/board-art.ts:720 (motifFor)
- scenario: The name generator can produce `Colander of Revenants`. The length-sorted substring scan finds `Revenant` before `Colander` and draws a revenant. In the generator's `HOUSEHOLD of FANTASY_NOUN` form, the art should depict the named household object, which already has a colander motif.
- evidence: read
- severity: low
- fix: src/react/stories/board-art.ts
- size: function
- cause: longest substring wins across separate noun phrases
- confidence: likely

## Files read
src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 4 findings, files read: 4 -->
