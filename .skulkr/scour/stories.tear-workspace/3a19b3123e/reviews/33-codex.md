## Switching to the preset zoom demo reuses a store with duplicate node IDs
- where: src/react/stories/ZoomFrame.stories.tsx:200 (InScrollers)
- scenario: Open the default Container demo and toggle preset on. Provider keeps the store populated by makeStore(true), while each newly mounted Zone tries to register its existing case ID. The story needs to remount Provider so the presets can register in the empty store prepared for that mode.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Provider captures store on mount
- confidence: sure

## The zoom story changes the strip layout when switching rendering APIs
- where: src/react/stories/ZoomFrame.stories.tsx:152 (Scroller)
- scenario: Compare the same fixed-size case in Container mode and preset mode. Container lays out the two panes with a 4px gap, while the preset lays them out with the default 0px gap. The preset toggle is meant to exercise the same zoom case through Zone, so both paths should start with the same strip configuration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preset omits the strip gap
- confidence: sure

## The layout map retains measurements for every dissolved group
- where: src/react/stories/map-insets.tsx:28 (MapInsetsProvider)
- scenario: In the Golden Layout tree story, repeatedly stack two panes, let the map measure the new wrapper, then drag one pane back out so the wrapper auto-prunes. Each wrapper gets a new ID. The measuring effect disconnects at unmount, but the provider keeps its entry forever and copies all accumulated entries when it records a new measurement. A dissolved group's measurement should be released.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reports insert or replace entries with no cleanup
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/ZoomFrame.stories.tsx
src/react/stories/board-art.ts
src/react/stories/map-insets.tsx
src/react/stories/nearestDropRect.ts

<!-- done: 3 findings, files read: 7 -->
