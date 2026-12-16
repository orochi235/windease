## An always-on-top palette masks the desktop’s top-window readout
- where: src/react/stories/ExoticDesktop.stories.tsx:253 (ReportTopWindow)
- scenario: Open Mac OS 9 WindowShade and click the exposed Finder body to raise it above Note Pad. The readout picks the greatest z across all placements, so it still names the always-on-top Application Switcher instead of Finder, the front window in the normal layer that the desktop story’s click-to-raise test expects.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: top-window selection includes the top layer
- confidence: sure

## The iPhone Home Screen cannot distinguish rearrangement targets in the same row
- where: src/react/stories/ExoticGrid.stories.tsx:83 (GroupFrame)
- scenario: On the iPhone Home Screen preset, drag Mail to the middle of Photos and then try the middle of Notes. Photos and Notes are in the same row. The story supplies a horizontal resolver for the dock only. The Home Screen falls back to vertical midpoint insertion, so both points choose the same seam and cannot move Mail to distinct positions in that row.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticGrid.stories.tsx
- size: function
- cause: row-major grid uses a one-axis insertion resolver
- confidence: sure

## Google Keep drops ignore which column the pointer is over
- where: src/react/stories/ExoticPack.stories.tsx:123 (Scenarios)
- scenario: In Google Keep, drag a later note toward the upper half of either of the first two side-by-side notes, at the same height. Both drops resolve to the same insertion seam because the default policy scans vertical midpoints in child order. The pointer over the second column should be able to address the second card independently of the first.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticPack.stories.tsx
- size: function
- cause: masonry cards use a vertical midpoint scan
- confidence: sure

## The active Chrome tab has no readable label in the 150-tab preset
- where: src/react/stories/ExoticDesktop.stories.tsx:139 (TabStrip)
- scenario: Open Chrome with 150 tabs. At the designed 1024px width, the tab wrappers all shrink to their 28px minimum. Each close button consumes 16px, and the label's horizontal padding consumes 8px of the 12px left. The resulting 4px text area cannot fit even the ellipsis in the story font. The scroller reveals the active tab wrapper, but the user still cannot read which tab is active.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-desktop.css
- size: line
- cause: minimum tab width leaves no room for its label
- confidence: sure

## Stacked i3 tabs are clipped when the stack gets shorter than its title bars
- where: src/react/stories/ExoticTrees.stories.tsx:73 (TabStrip)
- scenario: Open the Sway workspace and narrow it until a vertically stacked group is shorter than its combined title bars, or move additional tabs into that group. The stack strategy divides its available band height across all the tabs, but the story draws every tab at the nominal height. The enclosing stack cuts off the later buttons even though the strategy allocates them space, leaving those tabs unreachable by pointer.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticTrees.stories.tsx
- size: function
- cause: tab chrome ignores the strategy's clamped band geometry
- confidence: sure

## Adding a pane skips Pane 5 when the reference floater is enabled
- where: src/react/stories/Floating.stories.tsx:133 (addPane)
- scenario: Render the floating story with snap set to fill and the layer control enabled, then press Add a pane. The four tiles and the reference floater count toward the next pane number, so the first added tile is Pane 6. There are only four existing panes, so it should be Pane 5.
- evidence: read
- severity: low
- fix: src/react/stories/Floating.stories.tsx
- size: line
- cause: the counter excludes only one floater
- confidence: sure

## The Floating story leaves its root in the mounted lifecycle state
- where: src/react/stories/Floating.stories.tsx:64 (useZoneStore)
- scenario: Open Handle Band or any other Floating story. Store initialization shows the tiles and legend and never shows the root. React's Container still renders because it only suppresses hidden or destroyed parents, but the root of the displayed workspace is still mounted in the store. The repository requires a show transition for every node the story creates.
- evidence: read
- severity: low
- fix: src/react/stories/Floating.stories.tsx
- size: line
- cause: missing showNode call for the root
- confidence: sure

## The trading-desk instructions direct users to a tab stack that does not exist
- where: src/react/stories/ExoticTrees.stories.tsx:211 (Tree)
- scenario: Select the saved Trading Desk preset and try the instruction to drag a pane from a split into a tab stack. That workspace has strip, grid and desktop containers, with no stack to receive the pane. The instructions should describe a move users can perform in the selected workspace.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticTrees.stories.tsx
- size: line
- cause: preset-independent gesture instructions
- confidence: sure

## Files read
src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 8 findings, files read: 7 -->
