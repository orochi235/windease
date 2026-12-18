## Top window reports an icon after every window is minimized
- where: src/react/stories/ExoticDesktop.stories.tsx:299 (ReportTopWindow)
- scenario: In Windows 3.1, minimize Program Manager and File Manager while the other applications remain minimized. The readout picks a minimized application from the icon layer and reports it as Top window, even though no window is open on the desktop.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: icon filter omits windows minimized into the icon layer
- confidence: sure

## Adding a pane while pane 2 is split can reuse a live ID
- where: src/react/stories/Floating.stories.tsx:138 (addPane)
- scenario: In Snap Fill, split Pane 2 and then click Add a pane. Pane 2 is now nested, so the button counts three root panels and tries to register panel-4 again. The store throws DuplicateNodeError instead of adding a pane.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: ID allocation counts only top-level panels
- confidence: sure

## The active Chrome tab can open outside the visible frame
- where: src/react/stories/ExoticDesktop.stories.tsx:115 (TabStrip)
- scenario: Open Chrome with 150 tabs in a story pane narrower than its 1024px designed viewport. The strip scrolls Tab 150 into the right edge of the fixed-width stack, but the outer frame starts at its left edge and clips that part of the stack. The selected tab and close button require horizontal scrolling in the outer frame despite the preset promising to keep the active tab visible.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-desktop.css
- size: function
- cause: reveal uses the inner strip bounds without accounting for the outer scrollport
- confidence: likely

## Google Keep still uses vertical drop seams when switched to a row packer
- where: src/react/stories/ExoticPack.stories.tsx:75 (keepDropIntent)
- scenario: Choose Google Keep and select Shelf in the strategy control. Drag a note onto the left and right halves of the same neighboring note at the same height. Both locations produce the same insertion index because the callback only checks Y, so the user cannot choose the seam on either side of that note by dropping on the corresponding half of the row.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: drop intent is selected by preset alone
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
