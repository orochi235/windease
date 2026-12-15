## Chrome's tab strip puts every close button in the page tab order
- where: src/react/stories/ExoticDesktop.stories.tsx:154 (TabStrip)
- scenario: Open Chrome with 150 tabs and press Tab from the preset controls → keyboard focus visits the close buttons for 149 inactive tabs before reaching the active tab. Once inside the tablist, Tab continues through the close buttons instead of leaving the tablist through its selected-tab entry point. Give the tablist one sequential focus entry and make closing available from the selected tab with the keyboard.
- evidence: read
- severity: medium
- size: function
- cause: close buttons bypass the tab strip's roving tabindex
- confidence: sure

## Windows 8 Start screen reorder ignores the pointer's column
- where: src/react/stories/ExoticGrid.stories.tsx:167 (PresetView)
- scenario: In Windows 8 Start screen, hold a tile at a fixed vertical coordinate and drag it horizontally across multiple columns → the insertion calculation uses only y and returns the same child-order seam throughout. The column-major demo should target a seam in the column under the pointer.
- evidence: read
- severity: medium
- size: function
- cause: column-major grid delegates insertion to a single-axis midpoint scan
- confidence: sure

## Google Keep cannot scroll its card list during a reorder drag
- where: src/react/stories/ExoticPack.stories.tsx:120 (Scenarios)
- scenario: In Google Keep, grab a note near the top and hold it at the bottom edge of the 720px scroller to move it among notes farther down → the scroller stays put because the drop target has no scroll element. Edge dragging should advance the scroller so the later cards can be reached in the same gesture.
- evidence: read
- severity: medium
- size: line
- cause: scroll wrapper has no ref passed to Container
- confidence: sure

## Touch dragging claims the whole overflowing Firefox tab strip
- where: src/react/stories/ExoticStrip.stories.tsx:133 (PresetView)
- scenario: On a touchscreen, open Firefox with 100 tabs and swipe left across the tab row to reach later tabs → the reorder wrapper's touch-action prevents scrolling and the swipe initiates a reorder drag. An ordinary swipe across the row should let the user browse the tabs while leaving a way to reorder.
- evidence: read
- severity: medium
- fix: src/nuts/strip-scenarios/presets/firefox.ts
- size: line
- cause: full-width touch drag sources on a horizontal scroller
- confidence: sure

## Resizing an i3 stacked group can clip tabs that the strategy still allocates space for
- where: src/react/stories/ExoticTrees.stories.tsx:77 (TabStrip)
- scenario: In Sway Workspace, drag the seam between htop and the three-terminal stack down until the stack is 50px high → the strategy divides the available band into three bars of about 17px each, while the chrome keeps three 20px buttons and clips the final one. The visible, clickable tab bars should follow the actual layout.
- evidence: read
- severity: medium
- size: function
- cause: tab heights come from configured size instead of the layout's allocated bars
- confidence: sure

## Top Layer does not show the layer option changing which floating item is on top
- where: src/react/stories/Floating.stories.tsx:101 (useZoneStore)
- scenario: Open Top Layer and toggle its layer argument → the one floating legend stays above the same four tiled panes in both settings. Floating already stacks every floater above the tiles, so there is no overlapping normal floater against which the option can be observed.
- evidence: read
- severity: low
- size: function
- cause: the demo supplies only one floating item
- confidence: sure

## The flow demo clips part of its last pane when the grid wraps to one column
- where: src/react/stories/FlowMode.stories.tsx:107 (FlowVersusPlaced)
- scenario: Narrow the story stage to 320px in flow mode → with the grid's padding there is room for only one 150px-minimum column. The fifth 90px row extends past the fixed 460px stage and the zone clips it, so the last pane is partly hidden even though the demo promises responsive wrapping. The stage should accommodate the wrapped rows or let the user scroll to them.
- evidence: read
- severity: medium
- fix: src/react/stories/capabilities.css
- size: line
- cause: responsive grid inside a fixed-height clipped zone
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 7 findings, files read: 7 -->
