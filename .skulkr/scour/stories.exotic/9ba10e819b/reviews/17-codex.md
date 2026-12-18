## Adding a pane while pane 2 is split throws on a duplicate ID
- where: src/react/stories/Floating.stories.tsx:137 (addPane)
- scenario: In Snap Fill, press Split pane 2, or undo it, then Add a pane. The root now has three direct children of kind panel because a group replaced pane 2. The count generates panel-4, which already exists, and registration throws instead of adding pane 5.
- evidence: read
- severity: medium
- size: function
- cause: ID allocation from direct panel count
- confidence: sure

## The desktop readout reports a minimized icon as the top window
- where: src/react/stories/ExoticDesktop.stories.tsx:299 (ReportTopWindow)
- scenario: In Windows 3.1 Program Manager, minimize both initially open windows. The remaining application entries are icons in the desktop strategy, but keep kind window and have only minimized set. The Top window readout shows one of their IDs although no window is open.
- evidence: read
- severity: low
- size: function
- cause: icon-layer filter omits iconified windows
- confidence: sure

## The Keep drop handler uses vertical seams even after switching to a row packer
- where: src/react/stories/ExoticPack.stories.tsx:147 (Scenarios)
- scenario: Choose Google Keep and override its strategy with justified. Hover the left and right halves of a note in a multi-note row at the same height. Both positions choose the same insertion index because the Keep handler compares only y. For a justified row the left half should insert before the note and the right half after it.
- evidence: read
- severity: low
- size: function
- cause: drop intent selected by preset without checking the active strategy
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
