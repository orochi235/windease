## Chrome can start a tab drag when the user tries to swipe the tab strip
- where: src/react/stories/ExoticDesktop.stories.tsx:85 (Tab)
- scenario: Open Chrome with 150 tabs on a touchscreen and swipe a tab label toward earlier tabs. The label registers a drag source with the default touch policy even though this story uses a scrolling strip with no tear gesture. That makes an ordinary swipe compete with a tab drag. The strip should let the user pan across the tabs from a label.
- evidence: read
- severity: medium
- size: line
- cause: unconditional drag handle on tab labels
- confidence: likely

## Photoshop's two tab groups have no accessible names
- where: src/react/stories/ExoticDesktop.stories.tsx:173 (TabStrip)
- scenario: In the Photoshop panel dock preset, a screen-reader user navigating by tab lists encounters two unnamed tab lists, one for Layers and one for Properties. The user should be able to identify which group they entered without inspecting its tabs.
- evidence: read
- severity: low
- size: line
- cause: missing tablist accessible name
- confidence: sure

## Golden Layout's tab groups have no accessible names
- where: src/react/stories/ExoticTrees.stories.tsx:112 (TabStrip)
- scenario: Open the Golden Layout preset and navigate by tab lists with a screen reader. The editor, tools, and other tab groups appear as unnamed tab lists. Each group should expose a name that distinguishes it from its siblings.
- evidence: read
- severity: low
- size: function
- cause: missing tablist accessible name
- confidence: sure

## The restored legend still advertises a drag handle it no longer has
- where: src/react/stories/Floating.stories.tsx:219 (FloatingZone)
- scenario: In Restore Then Split, click the restore button. The legend is now a tiled child of the new strip group. Its chrome still advertises the 24px handle and corner snapping, but the strip supplies neither for that child. The rebuilt legend should describe the controls it actually has after restoration.
- evidence: read
- severity: low
- size: function
- cause: legend chrome reads the original story args after docking
- confidence: sure

## Unzooming the Firefox strip can leave its selected tab offscreen
- where: src/react/stories/ExoticStrip.stories.tsx:147 (PresetView)
- scenario: In Firefox with 100 tabs, press End from a tab to select and reveal Tab 97. Zoom the pinned strip using the dropdown, then choose no zoom. The scroll range collapses while zoomed, and unzooming restores Tab 97 as the selected tab without scrolling it back into view. The selected tab should be revealed when the full strip returns.
- evidence: read
- severity: low
- size: function
- cause: selected-tab scrolling is confined to the keyboard navigation handler
- confidence: likely

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 5 findings, files read: 7 -->
