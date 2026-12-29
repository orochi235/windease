## Switching the Zoom Frame preset leaves the story on its original store
- where: src/react/stories/ZoomFrame.stories.tsx:200 (InScrollers)
- scenario: Open the story with preset off and turn it on through the Ladle control. The Provider keeps the original store, so the new Zones try to register IDs already registered by makeStore and fail. Starting with preset on and switching off also leaves the Containers on the original store, which lacks their fixture records after the Zones unmount. Each mode should use the store prepared for it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Provider retains its initial store across a mode change
- confidence: sure

## Pruned tree groups leave measurements in the map cache
- where: src/react/stories/map-insets.tsx:73 (useReportMapInsets)
- scenario: In the Golden Layout tree story, repeatedly split a tab off into a new one-tab stack and drag the tab back so the temporary stack auto-prunes. Each measured temporary stack leaves its ID and insets in the mounted MapInsetsProvider. The record grows with the number of distinct temporary stacks, even when the live workspace returns to the same size. Unmounting a group should remove its cached measurement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observer cleanup leaves the reported entry behind
- confidence: sure

## Nearest-tile insertion reverses before and after on a descending axis
- where: src/react/stories/nearestDropRect.ts:30 (nearestInsertIntent)
- scenario: Use the nearest-tile callback on a horizontally reflected container, where the drop target reports axis x and descending true. With two 100px tiles and the first tile drawn at x=100–200, dropping at x=175 is on its leading half. The callback returns the seam after that tile, so the item lands on the opposite side. The insertion decision should follow the direction of the reported axis.
- evidence: read
- severity: low
- fix:
- size: line
- cause: midpoint comparison assumes an ascending axis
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
