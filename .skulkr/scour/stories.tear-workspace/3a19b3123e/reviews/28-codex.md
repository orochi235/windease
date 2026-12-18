## Tear-out arrow keys run backward in a right-to-left tab strip
- where: src/react/stories/TearOut.stories.tsx:289 (PanelStackTabs)
- scenario: In an RTL host, Channels sits visually between Paths on its left and Layers on its right. ArrowLeft from Channels activates Layers on its right. The drop handler already honors the strip's RTL direction, so keyboard and pointer disagree about which side is which.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arrow direction hard-coded to tab order
- confidence: sure

## Bounce countdown can disagree with the actual dwell deadline after a clock adjustment
- where: src/react/stories/Throttling.stories.tsx:147 (BounceDemo)
- scenario: If the system clock is corrected forward while a browser session is open, a later Bounce can show “gate opens in 0ms” throughout a 400ms dwell. The publisher calculates eligibleAt using performance.timeOrigin + performance.now(), while the countdown subtracts the adjusted Date.now(). The countdown should use the publication clock.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mixed wall and monotonic clocks
- confidence: sure

## Repeated keyboard tears hide earlier palettes and their focused Dock buttons
- where: src/react/stories/TearOut.stories.tsx:278 (PanelStackTabs)
- scenario: In Fixed mode, float Layers with Shift+Enter, Tab from its Dock button to the next active tab, and float that tab too. Both palettes are 240×200 at the same coordinates, so the newer palette completely covers Layers. Keyboard focus can still reach Layers' Dock button while it is covered, with no visible focus indicator or way to see that palette without moving or docking the newer one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: every keyboard tear reuses the same origin
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
src/react/stories/nearestDropRect.ts

<!-- done: 3 findings, files read: 5 -->
