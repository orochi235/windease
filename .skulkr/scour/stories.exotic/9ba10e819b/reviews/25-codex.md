## Tearing a focused Photoshop tab loses keyboard focus
- where: src/react/stories/ExoticDesktop.stories.tsx:243 (FloatingTab)
- scenario: In Photoshop Panel Dock, focus the Layers tab and drag it onto the canvas. The source tab button unmounts, and the floating replacement exposes only a span as its drag handle. There is no focus handoff, so the user cannot continue from the moved tab with the keyboard.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: tab moves replace the focused element without a focus handoff
- confidence: sure

## Moving a focused tree tab between groups loses keyboard focus
- where: src/react/stories/ExoticTrees.stories.tsx:113 (TabStrip)
- scenario: Focus the Main tab in Dockview VS Code and drag it by its label into the Terminal group. The old strip removes its button and the destination strip mounts a new selected button. Focus is left on the document instead of following the tab, so pressing an arrow immediately after dropping no longer navigates tabs.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticTrees.stories.tsx
- size: function
- cause: independent source and destination tab strips have no focus transfer
- confidence: sure

## Restoring and splitting the legend discards the keyboard's place in the story
- where: src/react/stories/Floating.stories.tsx:263 (FloatingZone)
- scenario: Tab to Restore from a snapshot and split the legend and press Enter. The Provider key changes, removing the focused button and mounting a disabled replacement, with no focus transfer to the resulting split or a nearby status target. Subsequent Tab navigation resumes from the document instead of the result of the action.
- evidence: read
- severity: low
- fix: src/react/stories/Floating.stories.tsx
- size: function
- cause: keyed store replacement removes the focused control
- confidence: sure

## Pack fill readout describes the old arrangement during a live drop preview
- where: src/react/stories/ExoticPack.stories.tsx:90 (Scenarios)
- scenario: In Google Keep, drag the 4,000px checklist from the first row to a slot after several rows of notes and hold the pointer there. The Container previews the reordered packing, so the checklist starts lower and the packed extent grows. The live fill readout still uses committed child order and keeps the old percentage until release, even though the canvas already shows the new extent.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticPack.stories.tsx
- size: function
- cause: the readout recomputes committed layout independently of the displayed preview
- confidence: likely

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 4 findings, files read: 7 -->
