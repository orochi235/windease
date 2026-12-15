## Launchpad scenario extraction silently removes apps the selected page failed to place
- where: src/nuts/grid-scenarios/presets/index.ts:69 (presetGridScenarios)
- scenario: Add `placement.cell: { col: 0, row: 5 }` to the first app in the exported Launchpad overflow preset's content, as when importing a saved position into its five-row grid. The flowed wrapper assigns the unplaceable app a page of its own and reports it in `unplaced`. Extraction filters by successful placements, so the inner-grid scenario runs with an empty item list and cannot reproduce the failure. It should retain the items assigned to that page, which the wrapper exposes through its page channel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: successful placement used as page membership
- confidence: sure

## Apps lose their visible identity in the iOS and Launchpad Docks
- where: src/nuts/grid-scenarios/presets/ios.ts:29 (IOS_CSS)
- scenario: Identify Safari in the iOS Dock or the Launchpad Dock, then reorder it. Both presets hide the app names and draw the same blank shape for all apps, with color keyed to DOM sibling position. Safari has no visible identifier, and any color the user associated with it can change on reorder. The demo should let a sighted user identify the named app before and after moving it.
- evidence: read
- severity: low
- fix: src/nuts/grid-scenarios/presets/launchpad.ts
- size: function
- cause: hidden labels and position-dependent icon styling
- confidence: sure

## Removing one app from the full-by-count Pixel page moves the remaining apps
- where: src/nuts/grid-scenarios/presets/pixel.ts:187 (PIXEL_PRESETS)
- scenario: Drag the first app, Phone, from the full home screen into the picker, which accepts it. Messages and all subsequent apps flow back one cell, leaving the last cell empty. The Pixel builder describes apps as staying where the user left them, and the other two variants give their apps explicit cells. This variant should leave the vacated first cell empty and preserve the other apps' positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full-page icons omit explicit cells
- confidence: sure

## A resized Pixel Weather widget keeps its original dimensions in its title
- where: src/nuts/grid-scenarios/presets/pixel.ts:114 (pixelHome)
- scenario: In the fragmented preset, move the clock to the picker to make room, drag the 3×3 Weather widget onto the home screen, then shrink it a row using its resize affordance. The title still says “Weather 3×3” while the story's live span label says “Requested 3×2.” The title should identify the widget without reporting stale dimensions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial span embedded in persistent title
- confidence: sure

## Windows 10 Start accepts tiles beyond the visible group without providing a group scroller
- where: src/nuts/grid-scenarios/presets/windows.ts:19 (win10Start)
- scenario: In the six-column preset, drag the 4×2 Edge tile from Explore into Productivity. Productivity goes from 48 to 56 occupied cells and needs at least ten rows, or 596px at a 56px cell height and 4px gap. The entire group gets 536px before its title and border take space. Its nested grid has no scroller, so the accepted tiles extend below the group instead of staying within a scrollable Start menu.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticGrid.stories.tsx, src/react/stories/exotic-grid.css
- size: function
- cause: uncapped fixed-height grid in a fixed-height group
- confidence: sure

## Files read
src/nuts/grid-scenarios/index.ts
src/nuts/grid-scenarios/pathological.ts
src/nuts/grid-scenarios/presets/excel.ts
src/nuts/grid-scenarios/presets/grafana.ts
src/nuts/grid-scenarios/presets/index.ts
src/nuts/grid-scenarios/presets/ios.ts
src/nuts/grid-scenarios/presets/keyboard.ts
src/nuts/grid-scenarios/presets/launchpad.ts
src/nuts/grid-scenarios/presets/nodes.ts
src/nuts/grid-scenarios/presets/periodic-table.ts
src/nuts/grid-scenarios/presets/pixel.ts
src/nuts/grid-scenarios/presets/windows.ts

<!-- done: 5 findings, files read: 12 -->
