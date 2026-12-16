## Desktop readout leaves the top window blank on stack presets
- where: src/react/stories/ExoticDesktop.stories.tsx:263 (ReportTopWindow)
- scenario: Open the Chrome 150-tabs preset and switch tabs. The stack places the selected page at z = 0, so the shared Top window readout stays blank even though the stack is showing a page. Report the selected page for stack presets or omit the window-specific field there.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: desktop depth threshold reused for a stack
- confidence: sure

## The pack preset picker cannot restore the original order of a reordered Keep board
- where: src/react/stories/ExoticPack.stories.tsx:106 (Scenarios)
- scenario: Choose Google Keep and rearrange notes. The story supports reordering but discards the shared picker's reset handle, so the user must leave the preset and select it again to recover the original board.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reset callback omitted for an interactive preset
- confidence: sure

## Short i3 stacks clip their lower title bars
- where: src/react/stories/ExoticTrees.stories.tsx:77 (TabStrip)
- scenario: In Sway Workspace, drag the seam below htop downward until the chat stack is about 40px tall. The stack strategy fits all three title bars into the available height, but the story still draws three 20px buttons inside a clipped frame. The lower title bars are partly or fully inaccessible by pointer.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: configured tab height used instead of layout-resolved tab rectangles
- confidence: sure

## Desktop tabs have no accessible association with their pages
- where: src/react/stories/ExoticDesktop.stories.tsx:79 (Tab)
- scenario: Navigate the Chrome preset with a screen reader. The active tab announces its selection, but its displayed page is a generic div with no tabpanel role or programmatic relationship to the tab. Moving from the selected tab to the page loses the panel semantics and its label.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: tab semantics applied only to the buttons
- confidence: sure

## Tree tabs have no accessible association with their panes
- where: src/react/stories/ExoticTrees.stories.tsx:50 (TreeTab)
- scenario: Navigate the Dockview tabs with a screen reader and select a different tab. The selected button updates, but the pane has no tabpanel role or programmatic relationship to the button, so assistive technology cannot identify which panel the tab controls.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: tab semantics applied only to the buttons
- confidence: sure

## Flow raise control has no visible stacking behavior to demonstrate
- where: src/react/stories/FlowMode.stories.tsx:208 (ReorderFlowZone)
- scenario: Turn on Raise focused panes and focus the first pane. Its rank rises in the store, but the panes occupy disjoint grid cells and the story provides no rank readout, so the control has no observable effect on stacking. Give the panes overlapping edges or expose their paint ranks so the gesture demonstrates the feature.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: disjoint pane geometry hides changes in paint order
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 6 findings, files read: 7 -->
