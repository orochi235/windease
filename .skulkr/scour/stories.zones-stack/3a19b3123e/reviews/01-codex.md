## Playground's Snapshot button produces JSON that deserialize rejects
- where: src/react/stories/Playground.stories.tsx:410 (serializeSafely)
- scenario: Click Snapshot and pass the copied JSON to deserialize as the story instructs. The object has no snapshot version and omits the strategy, placement, and capability data needed to restore the layout. It should be a snapshot deserialize can load.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hand-built debug summary in place of serialize
- confidence: sure

## Playground's Pin button throws after pinning is disabled
- where: src/react/stories/Playground.stories.tsx:207 (Playground)
- scenario: Uncheck allowsPinning in Main controls, then click Pin on Panel 1. The button still calls setPinned, which throws when the parent disallows pinning. The control should be unavailable while the parent refuses pins.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin action ignores the parent policy
- confidence: sure

## Recursive Split leaves its store exposed after the story unmounts
- where: src/react/stories/RecursiveSplit.stories.tsx:65 (SplitResize)
- scenario: Open Split Resize and navigate to another story without reloading. The departed store remains reachable as window.__store, and window.__windease still exposes the departed story's test API. Unmount should release the globals owned by the story.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global assignments without effect cleanup
- confidence: sure

## Playground leaves its store exposed after the story unmounts
- where: src/react/stories/Playground.stories.tsx:130 (Playground)
- scenario: Open Playground and navigate to a story that does not assign window.__store. The global still retains the Playground store and can be mistaken for the active story's store. Unmount should release the global owned by Playground.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global assignment without effect cleanup
- confidence: sure

## Playground can crash when users combine its grid capacity controls
- where: src/react/stories/Playground.stories.tsx:338 (ZoneControls)
- scenario: Enter 3 for maxCols and then 4 for maxItems in Main controls. Each input independently writes its key, leaving both in config. The grid throws on its next layout, taking down the demo instead of letting users switch capacity modes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent inputs for mutually exclusive options
- confidence: sure

## Playground leaves the Main–Dock and Sidebar resize seams inoperable
- where: src/react/stories/Playground.stories.tsx:170 (Playground group chrome)
- scenario: Try to resize Main against Dock in the initial layout. The interposed strip group computes a seam, but its Container leaves affordances disabled. Only the outer left/right seam can be dragged. The Sidebar's internal seams are also omitted by ZoneShell, although its setup describes interactive widget resizing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nested Containers omit affordances
- confidence: sure

## Playground lets a panel become a sibling of the demo zones
- where: src/react/stories/Playground.stories.tsx:271 (Playground)
- scenario: Drag Panel 1 onto the gap between the left-hand group and Sidebar. The gap lies within ROOT and outside its child drop targets, so ROOT accepts the drop. The panel becomes a third root-strip pane beside the fixed zone hosts. Layout-only containers should refuse panel drops so panels stay in Main, Sidebar, or Dock.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layout-only Containers register unrestricted drop targets
- confidence: sure

## Parallel Zones lets keyboard transfers bypass its four-panel limit
- where: src/react/stories/ParallelZonesDnd.stories.tsx:77 (ZoneShell)
- scenario: Send two of the three left panels right to fill the right zone, then focus the remaining left panel and press Shift+Right. The keyboard move calls moveNode without consulting upToFour and creates a fifth right panel, while a pointer drag of the same panel would be refused.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: story enforces capacity only in the pointer drop policy
- confidence: sure

## Flowed Pages inserts after a tile when dropped on its right half
- where: src/react/stories/Pages.stories.tsx:203 (beforeTileUnder)
- scenario: Drag a later tile onto the right half of the first tile on page 2. The resolver counts the first tile as preceding the cursor and inserts after it, although the story promises placement before the tile under the pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: midpoint insertion disagrees with the advertised tile hit rule
- confidence: sure

## Paged Grid loses its second drop row when the last card in that row leaves
- where: src/react/stories/PagedGrid.stories.tsx:47 (makeBoard)
- scenario: Switch to page 2 and drag room-2 into the inbox. With only room-1 in row 0, the alleged 3×2 board becomes a one-row board. Drop new-1 in the lower right where row 1 used to be and the cell resolver can only return row 0. The demo should preserve both rows even when one is empty.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed cols makes grid ignore rows, and maxItems only limits count
- confidence: sure

## Playground accepts row and maximum-column edits that its layout ignores
- where: src/react/stories/Playground.stories.tsx:381 (ZoneControls)
- scenario: Leave Main's default cols at 2 and type 1 into rows or maxCols. The control displays the new number, but Main still uses two columns and can place children in further rows. The controls should expose when those settings are inactive or let users switch sizing modes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controls ignore grid dimension precedence
- confidence: sure

## Packed cards extend underneath the count readouts
- where: src/react/stories/Pack.stories.tsx:90 (PackOverlay)
- scenario: Set Packed Boxes to shelf, width 160, height 120, and scroll overflow. The second box starts at y=88 and reaches y=138, directly beneath the readout anchored just below y=120. The text is painted over packed content. PocketOverlay uses the same positioning and also overlaps content when the packing extends below the viewport.
- evidence: read
- severity: low
- fix: src/react/stories/pack.css
- size: function
- cause: readout anchored to viewport height instead of the packed content extent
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

<!-- done: 12 findings, files read: 10 -->
