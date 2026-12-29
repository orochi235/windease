## The Photoshop readout reports tiled chrome as its top window
- where: src/react/stories/ExoticDesktop.stories.tsx:342 (ReportTopWindow)
- scenario: In Photoshop panel groups, drag the already-floating Color panel's tab into a docked group. With the only floating panel docked, the remaining root placements are the canvas and dock. The readout reports one of those as the top window instead of clearing the field.
- evidence: read
- severity: low
- size: function
- cause: root placement scan filters icons but includes canvas and dock chrome
- confidence: sure

## The pack statistics lag behind the live reorder preview
- where: src/react/stories/ExoticPack.stories.tsx:90 (Scenarios)
- scenario: In Google Keep with its preset column packer, drag the 212-item checklist toward the end of the order and hold before releasing. The live preview repacks the short notes before the checklist and moves the checklist farther down. The displayed fill percentage keeps using the old packing until release, even though the overlay and canvas have already switched to the preview.
- evidence: read
- severity: low
- size: function
- cause: statistics independently lay out committed children while Container draws the preview result
- confidence: likely

## The initial Firefox selection can open outside the visible tab strip
- where: src/react/stories/ExoticStrip.stories.tsx:141 (PresetView)
- scenario: Open Firefox with 100 tabs in a phone-width viewport, or reset the story at that width. The initial selected Tab 5 starts at 424px after the pinned strip and four 76px tabs. The scrollport starts at zero and only the keyboard-navigation handler scrolls a selected tab into view, so the initial selection is offscreen.
- evidence: read
- severity: low
- size: function
- cause: selected-tab scrolling is tied to keyboard navigation rather than initial selection and visibility
- confidence: sure

## Snap Fill's layer switch removes the window it is meant to compare against
- where: src/react/stories/Floating.stories.tsx:110 (useZoneStore)
- scenario: Open Snap Fill with layer enabled, then turn the layer control off. The reference floater disappears along with the legend's top-layer flag, so the user cannot compare the same two panes with their ordinary stacking order as they can in Top Layer.
- evidence: read
- severity: low
- size: design
- cause: reference presence depends on the layer value for fill snapping
- confidence: sure

## Files read
src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx
<!-- done: 4 findings, files read: 7 -->
