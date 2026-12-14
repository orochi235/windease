## Flowed tile drops land after the target on its right half
- where: src/react/stories/Pages.stories.tsx:203 (beforeTileUnder)
- scenario: Drag tile 1 onto the right half of tile 3 on the first page. The resolver counts tile 3 as preceding the seam, so tile 1 lands after tile 3 even though the story promises it lands before the tile under the pointer.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: midpoint comparison for a tile hit
- confidence: sure

## Moving the bottom-row card out of page 2 removes its second row
- where: src/react/stories/PagedGrid.stories.tsx:47 (makeBoard)
- scenario: On page 2, drag room-2 to the inbox. The remaining card fills the full grid height and the three bottom-row drop cells vanish. Grid ignores rows when cols is set, so fill:false has no row cap to preserve the advertised 3×2 board. Use maxRows in place of rows and maxItems to express the fixed capacity.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: ignored rows option with fixed cols
- confidence: sure

## Playground Snapshot produces JSON that deserialize rejects
- where: src/react/stories/Playground.stories.tsx:163 (Playground)
- scenario: Click Snapshot, copy the emitted JSON, and pass its parsed value to deserialize as the hint directs. The custom summary has no snapshot version and omits the container, membership, and layout data needed for a round trip.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: diagnostic summary used as a snapshot
- confidence: sure

## Playground Pin button throws after pinning is disabled
- where: src/react/stories/Playground.stories.tsx:199 (Playground)
- scenario: Uncheck allowsPinning in Main controls and click Panel 1's pin icon. The button still calls setPinned, which throws pinning-not-allowed, instead of disabling the action.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: pin action ignores the parent policy
- confidence: sure

## Playground's Main controls allow a grid configuration that throws during layout
- where: src/react/stories/Playground.stories.tsx:338 (ZoneControls)
- scenario: Enter 3 in maxItems and 2 in maxRows. Both controls immediately commit their values, and subsequent grid layout throws because maxItems and maxRows are mutually exclusive. The same happens with maxCols.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: mutually exclusive limits edited independently
- confidence: sure

## Playground renders no gutter between Main and Dock
- where: src/react/stories/Playground.stories.tsx:170 (Playground)
- scenario: Try resizing the horizontal divider between Main and Dock as directed by the story. Their group Container omits affordances, so the divider has no resize handle. Only the root's left-right gutter is enabled.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: nested group affordances omitted
- confidence: sure

## Playground leaves its store exposed after unmount
- where: src/react/stories/Playground.stories.tsx:129 (Playground)
- scenario: Open Playground and navigate to a story that does not set window.__store. The global still references the unmounted Playground store and retains its node tree.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: debug global has no effect cleanup
- confidence: sure

## Recursive zones leaves its store and snapshot hooks exposed after unmount
- where: src/react/stories/RecursiveSplit.stories.tsx:64 (SplitResize)
- scenario: Open Recursive zones and navigate to a story that does not set the debug globals. window.__store retains the old node tree, and window.__windease still exposes the snapshot helpers from the unmounted story.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: debug globals have no effect cleanup
- confidence: sure

## Parallel zones admits a fifth panel by keyboard and refuses it by pointer
- where: src/react/stories/ParallelZonesDnd.stories.tsx:77 (ZoneShell)
- scenario: Move two left panels into the right zone to bring it to four. A pointer drop of the last left panel is rejected, but focusing it and pressing Shift+Right moves it into the same zone. The four-panel rule lives only on the pointer drop target, although the story presents both gestures as ways to move a panel across.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: capacity enforced only by the drop target
- confidence: sure

## Playground's initial Main grid silently ignores the rows and maxCols controls
- where: src/react/stories/Playground.stories.tsx:338 (ZoneControls)
- scenario: In the default two-column Main grid, set rows to 1 or maxCols to 1. The input displays the new value, but the grid keeps its existing two-column, two-row layout. Both settings are ignored when cols is present, and the story leaves them editable without explaining the dependency.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: controls expose inactive grid options
- confidence: sure

## Playground omits the Sidebar's widget resize handles
- where: src/react/stories/Playground.stories.tsx:122 (ZoneShell)
- scenario: Try to drag the seam between Widget 1 and Widget 2 in the Sidebar. The strip emits the resize affordance, but ZoneShell never enables the renderer, so the resizable-children demo has no interactive edges.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: zone shell does not enable affordances
- confidence: sure

## Files read

src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx
src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 11 findings, files read: 10 -->
