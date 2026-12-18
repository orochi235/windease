## Keyboard tab navigation reverses visual direction in RTL
- where: src/react/stories/TearOut.stories.tsx:289 (PanelStackTabs)
- scenario: Set the stack to RTL as the story’s RTL drop test does. With Channels focused and Layers visually to its right, press Right Arrow. Focus moves left to Paths instead of right to Layers.
- evidence: read
- severity: low
- size: function
- cause: Arrow keys use child order without reading strip direction.
- confidence: sure

## A keyboard tear during a dock preview can strand the tab without a visible palette
- where: src/react/stories/TearOut.stories.tsx:276 (PanelStackTabs)
- scenario: Float Layers, leave keyboard focus on Channels, then hold the mouse while dragging the Layers chip over the stack. The incoming preview occupies the only body placement. Press Shift+Enter on Channels in body-size mode before releasing the mouse. Channels leaves the stack without a preferred size, so the floating strategy leaves it unplaced and there is no Dock button to get it back. The shortcut should supply the stack body size even if the tab has no current body placement.
- evidence: read
- severity: medium
- size: function
- cause: Float size depends on a preview placement for the selected source.
- confidence: likely

## The dwell countdown uses a different clock from the gate deadline
- where: src/react/stories/Throttling.stories.tsx:147 (BounceDemo)
- scenario: Start Bounce and have the OS correct its wall clock forward or backward. The countdown drops prematurely to zero or reports a longer hold, while publication still follows the monotonic deadline. Compute the countdown using the same clock as eligibleAt.
- evidence: read
- severity: low
- size: line
- cause: Subtracts wall-clock time from a monotonic epoch timestamp.
- confidence: sure

## Pointer-tearing the final focused tab leaves keyboard focus on the document body
- where: src/react/stories/TearOut.stories.tsx:259 (PanelStackTabs)
- scenario: Tear out two tabs, focus the final tab, and drag it onto the canvas. Its button unmounts and the focus recovery queries the now-empty tab strip for a replacement. Focus falls to the document body even though the new palette has a Dock button. The keyboard tear already hands off to that button when the final tab leaves.
- evidence: read
- severity: low
- size: function
- cause: Focus recovery assumes that the stack still has a tab stop after a pointer tear.
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
src/react/stories/nearestDropRect.ts

<!-- done: 4 findings, files read: 5 -->
