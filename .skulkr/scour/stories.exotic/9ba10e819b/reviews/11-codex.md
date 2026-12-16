## The Chrome preset's top-window readout stays blank with a visible tab
- where: src/react/stories/ExoticDesktop.stories.tsx:261 (ReportTopWindow)
- scenario: Open the Chrome tab preset or activate another tab. The stack places the active tab at depth 0, which the readout skips because its starting depth is also 0. The readout should show the visible tab ID or be omitted for a root stack.
- evidence: read
- severity: low
- size: line
- cause: zero depth used as the empty sentinel
- confidence: sure

## The packing story has no reset for reordered Google Keep notes
- where: src/react/stories/ExoticPack.stories.tsx:106 (Scenarios)
- scenario: Select Google Keep and reorder its notes with a drag. Its preset has `reorder: true`, so the drag changes the live store. The shared picker only renders Reset when given a callback, which this story omits. Restoring the preset order requires leaving the preset and selecting it again.
- evidence: read
- severity: low
- size: line
- cause: reset callback and run key omitted
- confidence: sure

## An app taken out of the full Pixel page cannot be dropped back into its now-empty cell
- where: src/react/stories/ExoticGrid.stories.tsx:88 (GroupFrame)
- scenario: In Android Full by Count, drag the first app to the picker, then drag it back to its vacant top-left cell. The page still registers an order control, so the engine rejects the cross-parent cell intent even though the vacant cell fits the app. The page should accept the app there and preserve its neighbors' cells.
- evidence: read
- severity: medium
- fix: src/nuts/grid-scenarios/presets/pixel.ts
- size: design
- cause: controlled order conflicts with incoming cell drops
- confidence: sure

## Chrome and Photoshop tabs have no accessible link to the bodies they activate
- where: src/react/stories/ExoticDesktop.stories.tsx:79 (Tab)
- scenario: Navigate between Chrome tabs with a screen reader. The buttons expose their selected state, but their rendered pages are plain divs without tabpanel semantics or tab associations. The active page should be discoverable as the selected tab's labelled panel.
- evidence: read
- severity: low
- size: function
- cause: tab semantics applied only to the strip
- confidence: sure

## The Firefox strip makes keyboard users tab through every app tab to leave the strip
- where: src/react/stories/ExoticStrip.stories.tsx:39 (Pane)
- scenario: Open Firefox 100 Tabs and press Tab from the first pinned tab to reach the control below the strip. All 100 tab buttons are sequential tab stops, and arrow keys cannot change the selection. The tab strip should have one sequential stop with keyboard movement between its tabs.
- evidence: read
- severity: low
- size: design
- cause: the tab strip uses independent buttons without shared keyboard navigation
- confidence: sure

## The i3 stacked pane clips tabs when the stack grows past its height
- where: src/react/stories/ExoticTrees.stories.tsx:77 (TabStrip)
- scenario: Narrow the i3 story until the lower-left stack is under 60px tall, or drag enough tabs into it in a wider viewport. The strategy clamps the band to the stack height and divides that room among the tabs, but the story still renders each bar at 20px inside an overflow-hidden stack. Lower tabs are partially or entirely out of pointer reach. The rendered bars should follow the layout's tab geometry.
- evidence: read
- severity: medium
- size: design
- cause: fixed tab heights bypass the layout's clamped band
- confidence: sure

## Tree tabs do not identify their active pane to assistive technology
- where: src/react/stories/ExoticTrees.stories.tsx:50 (TreeTab)
- scenario: In the i3 workspace, switch from Firefox to the nested DevTools split with a screen reader. Selection changes on the tab, but its body is rendered as an ordinary group with no tabpanel relationship. The selected tab should identify its labelled panel, including when it contains a nested layout.
- evidence: read
- severity: low
- size: function
- cause: tab semantics applied only to the strip
- confidence: sure

## Adding a tiled pane can skip the next pane number when the reference floater is enabled
- where: src/react/stories/Floating.stories.tsx:135 (addPane)
- scenario: Render the fill story with its supported `layer` argument enabled and click Add a pane. The reference floater is counted alongside the four tiled panes, so the first new tile is Pane 6. It should be Pane 5, as in the fill story without a reference floater.
- evidence: read
- severity: low
- size: line
- cause: reference floater counted as a tiled pane
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx
<!-- done: 8 findings, files read: 7 -->
