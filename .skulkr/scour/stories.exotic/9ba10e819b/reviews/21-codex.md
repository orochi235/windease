## Closing background Chrome tabs jumps to the active tab at the far end
- where: src/react/stories/ExoticDesktop.stories.tsx:124 (TabStrip)
- scenario: In Chrome with 150 tabs, scroll horizontally to Tab 1 while Tab 150 stays selected and click Close Tab 1. The change in tab count runs scrollToActiveTab and sends the strip back to Tab 150, so the adjacent background tabs disappear just as the user is working with them. Closing a background tab should preserve the local view when selection stays put.
- evidence: read
- severity: low
- size: function
- cause: active-tab reveal runs on every change in tab count
- confidence: sure

## Pack fill counts an occupied prefix as the entire fixed atlas
- where: src/react/stories/ExoticPack.stories.tsx:108 (Scenarios)
- scenario: Select the stb_rect_pack 2048×2048 atlas at its preset width. The 2048×8 ramp and 1,200 4×4 tiles occupy 35,584 square pixels, under 1% of the atlas. Skyline puts the ramp first and the tiny tiles in three rows immediately below it, so the readout divides by roughly 2048×20 and shows about 87% fill even though almost all of the fixed atlas is empty.
- evidence: read
- severity: medium
- size: line
- cause: fixed-bin utilization uses the occupied bottom edge as its height
- confidence: sure

## Clearing Firefox tab zoom leaves the selected tab offscreen
- where: src/react/stories/ExoticStrip.stories.tsx:148 (PresetView)
- scenario: In Firefox with 100 tabs, use End to select and reveal Tab 97. In Zoomed, pick Tab 1 so the strip shows only that pane and loses its horizontal scroll extent. Clear Zoomed. Tab 97 becomes the selected tab again, but the story does not reveal it when the long strip returns. The visible strip opens at the beginning with its selected tab offscreen.
- evidence: read
- severity: low
- size: function
- cause: selected-tab scrolling is tied to keyboard navigation only
- confidence: sure

## Dragging a focused tab into another stack loses keyboard focus
- where: src/react/stories/ExoticTrees.stories.tsx:73 (TabStrip)
- scenario: In Golden Layout, focus the Search tab and drag it into the Chat stack, which activates the arriving tab and removes the now-empty Search stack. The focused Search button unmounts, and the new Search button in Chat receives no focus. The next arrow key therefore does not navigate Chat's tabs. The same handoff is missing when a focused Photoshop tab is dragged directly between docked groups.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: design
- cause: tab focus is local to each strip and is only moved for keyboard selection or explicit close
- confidence: likely

## A taller title band covers the Floating story's own button
- where: src/react/stories/Floating.stories.tsx:226 (FloatingZone)
- scenario: Open HandleBand with the story argument handleSize set to 80. The 110px legend still has room below the 80px band for its button, but the normal legend body keeps the same 8px padding as with the default 24px band. Its button sits within the drag hit area and a pointer click cannot increment the counter, contrary to the HandleBand demo. Only the fill variant positions its button using handleSize.
- evidence: read
- severity: low
- fix: src/react/stories/floating.css
- size: function
- cause: the normal legend body ignores the title-band height
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx
<!-- done: 5 findings, files read: 7 -->
