## The Desktops story puts most of its drop target offscreen on phones
- where: src/react/stories/Pages.stories.tsx:194 (Desktops)
- scenario: Open the story at 360 CSS px and try to drag Photos from the inbox to the desktop. The row is 760 px wide and keeps the inbox and desktop side by side. Only a sliver of the desktop is in the initial viewport, and most of the seeded Editor and its page menu lie past the right edge. Users have to pan the page to reach desktop controls that could fit in a stacked layout.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: function
- cause: fixed-width side-by-side layout
- confidence: sure

## The Parallel Zones instructions describe vertical reordering as a transfer
- where: src/react/stories/ParallelZonesDnd.stories.tsx:133 (DragBetween)
- scenario: Focus Alpha in the initial layout and press Shift+Down, following the instruction to use Shift plus an arrow to send the panel across. The move takes Bravo's slot in the left zone because Down navigates to Bravo. The cross-zone instruction should specify the horizontal arrows.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyboard hint omits direction constraint
- confidence: sure

## Adding Dock tools can push the Sidebar past the Playground's clipped canvas
- where: src/react/stories/Playground.stories.tsx:107 (makeStore)
- scenario: Open Playground with an 800 px-wide canvas and use the enabled Add Tool button until there are eight tools. The Dock defaults to squeeze, so its 100 px per-tool minimums plus gaps and padding impose an 854 px minimum on Main's whole column. The root then needs at least 1030 px including Sidebar and its gap. The canvas keeps its fixed available width and the root's windease-zone clips Sidebar, even though the Dock has its own scroll wrapper that could contain the tool overflow.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Dock propagates scrollable content floors to the outer split
- confidence: sure

## Files read

src/react/stories/Pages.stories.tsx  
src/react/stories/ParallelZonesDnd.stories.tsx  
src/react/stories/Playground.stories.tsx  
src/react/stories/PresetInfo.tsx  
src/react/stories/PresetPicker.tsx  
src/react/stories/PresetStyle.tsx  
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 3 findings, files read: 7 -->
