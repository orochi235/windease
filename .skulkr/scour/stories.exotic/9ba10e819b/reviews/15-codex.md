## The desktop reports an iconified application as the top window
- where: src/react/stories/ExoticDesktop.stories.tsx:299 (ReportTopWindow)
- scenario: Minimize Program Manager and File Manager in the Windows 3.1 preset. The remaining desktop placements are all icons, but the Top window readout names a minimized application. It should be empty until a window is restored.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the depth scan excludes permanent icons but includes windows projected into the icon layer
- confidence: sure

## Resizing the Chrome preset can hide its active tab
- where: src/react/stories/ExoticDesktop.stories.tsx:119 (TabStrip)
- scenario: Open Chrome with 150 tabs at a wide browser size, then narrow the browser window. The initially selected last tab was aligned to the old right edge. The tab strip narrows, but the visibility correction only runs when selection or tab count changes, leaving the active tab and its close button offscreen until another interaction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: active-tab scrolling does not observe the tab strip width
- confidence: sure

## The Google Keep shelf override reads horizontal drops as vertical ones
- where: src/react/stories/ExoticPack.stories.tsx:147 (Scenarios)
- scenario: Select Google Keep and override the strategy to Shelf. Drag a note to the left versus right half of a neighboring note at the same height in a row. Both points return the same insertion seam because the column-specific resolver compares only y, so the two sides of a note cannot request before versus after in the row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the drop resolver is selected by preset ID alone and assumes the original strategy
- confidence: sure

## Tab from the initially active Dockview tab stops on its layout wrapper
- where: src/react/stories/ExoticTrees.stories.tsx:132 (useTabPanel)
- scenario: Open Dockview VS Code, focus the selected util.ts tab, and press Tab. The store already focuses util.ts from the saved workspace, so Container gives its outer group tabindex 0. The story gives the inner tabpanel tabindex 0 as well. The first Tab lands on the outer group and the second lands on the intended tabpanel.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: design
- cause: story tabpanel and Container wrapper each own a sequential focus stop for the same pane
- confidence: sure

## Adding a pane while pane 2 is split throws a duplicate ID error
- where: src/react/stories/Floating.stories.tsx:138 (addPane)
- scenario: Open Snap Fill, click Split pane 2, then click Add a pane. There are now three direct panel children because panel-2 is inside the split group. The add handler generates panel-4, which already exists, and throws instead of adding a pane. Adding a pane before the split produces the same collision with panel-5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct panel count is used to allocate a store-wide ID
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
