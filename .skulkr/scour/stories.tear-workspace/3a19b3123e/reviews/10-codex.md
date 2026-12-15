## ASizedRootLeftAlone leaves an invisible Dock in the store
- where: src/react/stories/Workspace.stories.tsx:249 (ASizedRootLeftAlone)
- scenario: Open the two-root sidebar demo. The shared store factory also shows Dock, Terminal, and Problems. They are present in root and navigation queries and would be serialized even though this story never mounts Dock.
- evidence: read
- severity: low
- fix:
- size: function
- cause: two-root demo seeds the three-root fixture
- confidence: sure

## Inactive Tear Out tabs point assistive technology at the selected tab’s panel
- where: src/react/stories/TearOut.stories.tsx:214 (PanelStack)
- scenario: Open the story with Layers selected and inspect Channels or Paths in the tab list. Their aria-controls resolves to the mounted panel labelled Layers. Each tab should identify its own panel so following the relationship cannot land on another tab’s content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared panel ID for all tabs
- confidence: sure

## The Bounce story shows a getPending call that fails to typecheck
- where: src/react/stories/Throttling.stories.tsx:237 (BounceDemo)
- scenario: Copy store.getPending() from the passthrough explanation into TypeScript. Store.getPending requires a NodeId, so the example fails to compile. The countdown demonstrates the working call with BOUNCE_PANEL.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted required node ID in example
- confidence: sure

## Cold Start Flood cannot reveal all 24 panels in one wave through its controls
- where: src/react/stories/Throttling.stories.tsx:454 (ColdStartFlood.argTypes)
- scenario: Set the batch slider to its maximum of 24, keep a visible delay between waves, and click Register 24 panels. The first registration also publishes the zone's updated child order, using one of the 24 record slots. The readout stops at 23/24 until the second wave. The demo describes an all-at-once reveal for a large batch, but the controls never offer the required budget of 25.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slider budget counts panels but the publisher counts the parent too
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 4 findings, files read: 4 -->
