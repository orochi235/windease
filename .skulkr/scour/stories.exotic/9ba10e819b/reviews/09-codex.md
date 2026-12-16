## Closing a focused Chrome tab with its close button can strand keyboard focus
- where: src/react/stories/ExoticDesktop.stories.tsx:169 (TabStrip)
- scenario: In Safari, focus the active tab label with the keyboard and click its × button. Safari leaves the button unfocused, so closing removes the focused label while the focus recovery flag stays false. Focus should move to the selected previous tab, as it does when closing the same tab with Delete.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: focus recovery checks only the close button
- confidence: likely

## The Pack scenario picker leaves Ladle's scenario control on the previous scenario
- where: src/react/stories/ExoticPack.stories.tsx:72 (Scenarios)
- scenario: Open the default Pinterest scenario and use the in-story picker to select Masonry.js. The canvas and in-story picker show Masonry while the Ladle scenario control still shows Pinterest. Selecting that already-selected Pinterest option in Ladle cannot send a changed argument to switch the canvas back.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticPack.stories.tsx, src/react/stories/PresetPicker.tsx
- size: design
- cause: independently controlled selectors for one scenario
- confidence: sure

## Dock icons lose their visual identities after dragging in another app
- where: src/react/stories/ExoticGrid.stories.tsx:108 (Tile)
- scenario: In the iPhone Dock preset, drag Mail into the Dock beside Phone. They share the silver icon style, and the dock CSS hides the only rendered app name. The two icons are visually identical and the story offers no way to reveal their names at the point of interaction.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticGrid.stories.tsx, src/nuts/grid-scenarios/presets/ios.ts
- size: function
- cause: dock chrome suppresses labels on generic icons
- confidence: sure

## The Strip preset picker and Ladle control can show different presets
- where: src/react/stories/ExoticStrip.stories.tsx:163 (Presets)
- scenario: Choose one preset in Ladle and then choose Firefox with the in-story picker. The live story shows Firefox while Ladle still shows the original preset. Selecting the original entry in Ladle again cannot change the argument because that entry is already selected.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx, src/react/stories/PresetPicker.tsx
- size: design
- cause: independently controlled selectors for one preset
- confidence: sure

## A short Sway stack clips tabs that its strategy reserves room to display
- where: src/react/stories/ExoticTrees.stories.tsx:77 (TabStrip)
- scenario: Open Sway Workspace, move two panes into the left stacked group, then narrow the story frame to 250px. The group's 60% share of the frame height is about 84px. The strategy divides the available band among five tabs, but the story draws five 20px buttons. The wrapper clips the last button to a sliver, and a narrower frame hides it entirely.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticTrees.stories.tsx
- size: function
- cause: fixed CSS tab heights ignore the strategy's clamped band geometry
- confidence: sure

## The tree tabs have no accessible relationship to the content they switch
- where: src/react/stories/ExoticTrees.stories.tsx:50 (TreeTab)
- scenario: Navigate the Slack and Spotify tabs in Sway Workspace with a screen reader. The selected state changes, but neither tab identifies its controlled panel and the body only exposes a generic group. A user navigating by tab panel cannot find the content associated with the selected tab.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticTrees.stories.tsx
- size: function
- cause: tab roles without named and linked tab panels
- confidence: sure

## Adding panes in Snap Fill can clip the legend's button
- where: src/react/stories/Floating.stories.tsx:168 (FloatingZone)
- scenario: Snap the legend into a pane, then click Add a pane seven times. The two-column grid now divides the fixed stage into six rows, and the legend shrinks to the snapped row's roughly 51px height. Its two text lines and padding push the button below the clipped bottom edge. Reflow should leave the example's button reachable, including while the legend stays snapped.
- evidence: read
- severity: low
- fix: src/react/stories/Floating.stories.tsx, src/react/stories/floating.css
- size: function
- cause: fixed legend content has no overflow path in a shrinking slot
- confidence: likely

## The flow reorder story gives no visible demonstration of raising a pane
- where: src/react/stories/FlowMode.stories.tsx:216 (ReorderFlowZone)
- scenario: Enable Raise focused panes, then click First and Third. The story puts the panes in separate 120px columns with an 8px gap and renders no rank readout. The resulting z-index changes have no visible effect because the panes never overlap, so the checkbox's effect can only be verified in developer tools.
- evidence: read
- severity: low
- fix: src/react/stories/FlowMode.stories.tsx
- size: function
- cause: separated panes never exercise paint-order changes visually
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
