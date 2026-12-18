## Adding a pane after splitting pane 2 tries to register an existing ID
- where: src/react/stories/Floating.stories.tsx:138 (addPane)
- scenario: Open Snap Fill, click Split pane 2, then click Add a pane. The split replaces pane 2 in the root child list with a group, so the count of root panels falls to three. Add a pane tries to register panel-4, which still exists, and throws instead of adding a new pane.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: ID derived from root panel count
- confidence: sure

## The desktop readout calls a minimized icon the top window
- where: src/react/stories/ExoticDesktop.stories.tsx:299 (ReportTopWindow)
- scenario: In Windows 3.1 Program Manager, minimize Program Manager and File Manager. The desktop now displays only icons, but the Top window readout still names an iconified application. Iconified windows retain kind window and lack placement.icon, so they survive the readout's filter. The readout should be empty until a window is restored.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: icon-layer classification ignores minimized windows
- confidence: sure

## Chrome's selected tab opens outside the visible frame on narrow screens
- where: src/react/stories/ExoticDesktop.stories.tsx:115 (TabStrip)
- scenario: Open Chrome with 150 tabs on a viewport around 390px wide. The stack remains 1024px wide inside a separately scrolling frame. The effect scrolls the tab strip just far enough to put tab 150 at the right edge of the 1024px strip, beyond the right edge of the frame the user can see. Tab 150 should be visible when the preset opens.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-desktop.css
- size: function
- cause: visibility measured against the inner strip alone
- confidence: sure

## Google Keep keeps a vertical insertion rule when switched to a row packer
- where: src/react/stories/ExoticPack.stories.tsx:147 (Scenarios)
- scenario: Choose Google Keep and switch Strategy to shelf. Drag a later note across the divider between the first two cards in a row, keeping the pointer near the upper edge. Just inside the first card's right edge the drop inserts before the first card, and just inside the second card's left edge it inserts before the second. Both positions point to the same horizontal seam between the two cards and should insert there. The custom intent keeps testing the pointer against the nearest card's vertical midpoint even after switching from column packing to shelf rows.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: drop axis tied to preset instead of active strategy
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
