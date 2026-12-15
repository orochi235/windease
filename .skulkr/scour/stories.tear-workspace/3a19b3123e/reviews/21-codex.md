## Dragging the selected tab can leave its selected tabpanel hidden from assistive technology
- where: src/react/stories/TearOut.stories.tsx:254 (PanelStackTabs)
- scenario: Click Layers to set it as the active tab, then drag Layers over another tab without releasing → the stack still selects Layers by its explicit activeId, but Container gives the preview source an inert, aria-hidden wrapper. The tab button still advertises an accessible Layers panel, and the story omits its placeholder because Layers is selected. The selected tab and its accessible body should agree during the preview.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: design
- cause: selected state uses preview placement without accounting for the hidden preview source
- confidence: sure

## The flood caption promises staggered publication in passthrough mode
- where: src/react/stories/Throttling.stories.tsx:399 (FloodDemo)
- scenario: Turn throttled off, leave staggerBatch at 1, and click Register 24 panels → all 24 publish together, while the caption still says a small batch makes the count climb in visible steps. The caption should describe immediate publication in passthrough mode.
- evidence: read
- severity: low
- fix:
- size: function
- cause: caption ignores the active throttle mode
- confidence: sure

## The Bounce caption describes dwell even when the story has disabled throttling
- where: src/react/stories/Throttling.stories.tsx:230 (BounceDemo)
- scenario: Keep dwellMs at its default 150 and turn throttled off → the caption still says only the final visible row will publish at 150ms, but every row publishes. The explanation should make the 150ms example conditional on throttling being enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the dwell example omits the throttle-mode condition
- confidence: sure

## A touch swipe on a worktree panel starts a move instead of scrolling the crowded row
- where: src/react/stories/Workspace.stories.tsx:105 (CHROME panel renderer)
- scenario: Add enough worktrees to overflow the row on a phone and swipe horizontally starting in the middle of Editor → the whole panel has touch-action: none, so the browser cannot pan the scroller and the swipe starts a drag. Releasing over the next column can move Editor. A swipe over the panel should let the host row scroll, with a separate grip or hold gesture for moving a panel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-pane drag grip claims touch inside a horizontal scroller
- confidence: sure

## The Coat Hook artwork ends 20 units above the motif baseline
- where: src/react/stories/board-art.ts:65 (MOTIFS.hook)
- scenario: Generate a name such as Belgian Coat Hook through artifactName → motifFor picks hook, whose lowest silhouette point is y=80. Its drawing leaves the bottom fifth of the box empty even though the motif contract sets the bottom of the silhouette at y=100.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hook path coordinates use a different baseline
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 5 findings, files read: 4 -->
