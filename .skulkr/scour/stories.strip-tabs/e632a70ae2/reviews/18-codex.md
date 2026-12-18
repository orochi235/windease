## The desktop Properties map draws the portion of oversized windows that the demo clips
- where: src/react/stories/StrategyMap.tsx:89 (mapTree)
- scenario: Open the unplugged-second-monitor preset. Its 1600×1000 Xcode window exceeds the 1280×800 display. The story uses a fitted frame with hidden overflow because scrolling was not explicitly requested, but the map only clips for an explicit `overflowMode: 'clip'` and draws the full Xcode rectangle. The map should use the demo's actual clipping boundary while retaining the full extent for scrollable demos.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx, src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: strategy overflow option used as the host clipping policy
- confidence: sure

## The fallback control restores panes the user closed or hid
- where: src/react/stories/TabStack.stories.tsx:342 (ShowAndFallback)
- scenario: Close or hide LICENSE, or drag Notes into Docs, then change the fallback radio control. A fresh store and keyed Provider restore LICENSE and put Notes back in the root. Changing the fallback on the mounted stack should preserve its membership, visibility and current selection, then use the new policy on the next departure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: policy argument rebuilds the store
- confidence: sure

## Changing the tab band edge or mode discards panes added to the demo
- where: src/react/stories/TabStack.stories.tsx:517 (TabsAndSide)
- scenario: Click Add a pane, select the new tab, then set side to bottom or switch to strip. The story rebuilds the stack with only the three seed panes. The added pane and its selection should survive a change to how the band is laid out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout arguments rebuild the store
- confidence: sure

## The active readout disagrees with the selected tab during an incoming preview
- where: src/react/stories/TabStack.stories.tsx:282 (ActiveReadout)
- scenario: Hold Notes over Docs before releasing it. The in-scope tab strip marks Notes selected and the preview displaces the LICENSE body, while the external readout still says “Showing: license.” The label should identify the committed selection explicitly or report the previewed tab.
- evidence: read
- severity: low
- fix:
- size: line
- cause: committed selection labeled as the displayed selection
- confidence: sure

## Adding the final stacked pane disables the focused button without transferring focus
- where: src/react/stories/TabStack.stories.tsx:572 (TabsAndSide)
- scenario: In the default top stacked mode, use the keyboard to activate Add a pane four times. The fourth activation reaches seven tabs and disables the button holding focus. The browser can drop focus to the document, and the newly added tab is behind the button in document order. Keep keyboard focus on a reachable control or move it to a tab or capacity status when the add reaches the limit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: capacity transition disables the active control
- confidence: likely

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 5 findings, files read: 4 -->
