## The Photoshop story reports the canvas as its top window after the last palette docks
- where: src/react/stories/ExoticDesktop.stories.tsx:346 (ReportTopWindow)
- scenario: Open Photoshop Panel Dock and drag the Color chip into the Layers stack. The workspace then has only the canvas and dock as direct placements. Both have strip depth zero, so the readout reports ps-canvas as the top window even though no window is floating on the workspace.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: line
- cause: background and dock placements qualify as windows
- confidence: sure

## Restore Then Split keeps asking users to drag a legend that no longer floats
- where: src/react/stories/Floating.stories.tsx:287 (FloatingZone)
- scenario: Click Restore from a snapshot and split the legend. The restore control disables and the legend moves inside a strip, losing its floating drag handle. Both hints still describe a draggable floating legend, leaving the story without instructions that match the restored view.
- evidence: read
- severity: low
- fix: src/react/stories/Floating.stories.tsx
- size: function
- cause: gesture hints ignore the restored state
- confidence: sure

## Splitting pane 2 commits before its undo behavior and title are installed
- where: src/react/stories/Floating.stories.tsx:163 (toggleSplit)
- scenario: Click Split pane 2 in Snap Fill. The split registers and shows panel-2b and delivers its events before the handler sets autoUnsplit and the new title in separate commits. A listener at the split commit sees a visible half whose group cannot yet undo itself on removal and whose title is still unset. The click should publish the configured group and half together.
- evidence: read
- severity: low
- fix: src/react/stories/Floating.stories.tsx
- size: function
- cause: a single story action spans three store transactions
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
