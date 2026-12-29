## Changing the zoom story's preset control leaves the old store mounted
- where: src/react/stories/ZoomFrame.stories.tsx:200 (InScrollers)
- scenario: Open the Container version, then switch the preset control to Zone. The story constructs an empty store for Zone to populate, but Provider keeps the original prepopulated store with the same node IDs. Switching from Zone to Container likewise discards the freshly populated store and leaves Container reading the store that its outgoing Zone presets own. The control should remount the Provider with the selected variant's store.
- evidence: read
- severity: medium
- fix: src/react/stories/ZoomFrame.stories.tsx
- size: line
- cause: missing Provider key on store replacement
- confidence: sure

## The layout map retains measurements for every removed split group
- where: src/react/stories/map-insets.tsx:73 (useReportMapInsets)
- scenario: In Golden Layout, repeatedly split a stack by dropping a tab on its edge, then move that tab back into another stack so its temporary wrapper auto-prunes. Each measured wrapper has a generated node ID. Observer cleanup disconnects it, but MapInsetsProvider keeps that ID and its measurements for the rest of the story. Repeated splits grow the map and the cost of copying it even when the live tree returns to its starting size.
- evidence: read
- severity: low
- fix: src/react/stories/map-insets.tsx
- size: design
- cause: measurements lack registration cleanup
- confidence: sure

## Holding the tear shortcut can immediately dock the palette again
- where: src/react/stories/TearOut.stories.tsx:385 (Palette)
- scenario: Hold Shift+Enter on a focused tab long enough for Enter to auto-repeat. The first keydown tears the tab out and moves focus to its native Dock button. A repeated Enter can activate that button, docking the tab again while the user is still holding the tear shortcut. The repeat can reach the newly focused tab and tear it out again.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: shortcut moves focus without guarding repeated key activation
- confidence: likely

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/ZoomFrame.stories.tsx
src/react/stories/board-art.ts
src/react/stories/map-insets.tsx
src/react/stories/nearestDropRect.ts

<!-- done: 3 findings, files read: 7 -->
