## The Floating story keeps asking users to drag the legend after the restore has docked it
- where: src/react/stories/Floating.stories.tsx:287 (FloatingZone)
- scenario: In Restore Then Split, drag the legend and press Restore from a snapshot and split the legend. The legend now lives inside a strip and has no floating drag affordance, but the disabled button is still followed by the instruction to drag and restore. The corner variant also still identifies a blue drag handle and active snap targets. After restoring, the instructions should describe the restored split.
- evidence: read
- severity: low
- fix:
- size: function
- cause: instructions depend on the args alone
- confidence: sure

## Fixed-width Tree tab padding can push tabs outside the clickable strip
- where: src/react/stories/ExoticTrees.stories.tsx:113 (TabStrip)
- scenario: In Golden Layout, dock several tabs together, then narrow their column with a divider or narrow the story viewport. Each tab still consumes at least 16px of horizontal padding even when its text box shrinks to zero. Once those minimums exceed the column width, the strip clips the trailing tabs, including the active tab if it sits at the end. There is no pointer-operated means to scroll the strip to the clipped tabs, so they cannot reliably be clicked or dragged out again.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-trees.css
- size: function
- cause: clipped tab strip with no overflow navigation
- confidence: likely

## Snap Fill exposes a Snap to Panes control that cannot change snapping
- where: src/react/stories/Floating.stories.tsx:353 (SnapFill)
- scenario: Open Snap Fill and flip the inherited snapToPanes control. The control rebuilds the store and discards any added panes and split, yet dragging still fills the pane under the pointer in both settings. The fill reducer always consults pane geometry and never uses the corner-snapping branch where snapToPanes changes the targets. The fill story should omit this control.
- evidence: read
- severity: low
- fix:
- size: design
- cause: corner-mode controls are inherited by the fill story
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 3 findings, files read: 7 -->
