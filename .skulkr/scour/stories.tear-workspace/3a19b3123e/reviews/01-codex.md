## Changing tear size leaves the original tear configuration active
- where: src/react/stories/TearOut.stories.tsx:222 (TearOut)
- scenario: Switch the Ladle size control from body to fixed and tear out a tab. The caption promises 240×200, but Provider captures the initial store, so the drag still uses body sizing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unkeyed provider retains initial store
- confidence: sure

## Bounce retains every completed timeout handle
- where: src/react/stories/Throttling.stories.tsx:209 (BounceDemo)
- scenario: Replay Bounce and periodically clear the log. Each completed run adds two handles to the cleanup array, and clearing the log leaves them there. The bookkeeping grows until unmount even after both callbacks have completed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: completed handles never removed
- confidence: sure

## Send to main moves the previously focused panel after focus changes within one root
- where: src/react/stories/Workspace.stories.tsx:160 (FocusedRoot)
- scenario: Click Files, then Outline in the sidebar, then click Send to main. The subscription snapshot remains the Sidebar ID, so React keeps the callback that captured Files and sends Files instead of Outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription omits the focused panel ID
- confidence: sure

## Truth vs. Published misses truth-only changes
- where: src/react/stories/Throttling.stories.tsx:539 (TvpDemo)
- scenario: Start churn with the default 150ms dwell and 32ms notify window. The first panel changes truth at the first churn tick, but the store skips subscriber notification while that change is held. The table keeps the previous truth value throughout that first hold and can jump straight to matching truth and published values when the change lands.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: truth readout subscribes only to published updates
- confidence: sure

## Bounce initially reports an already open gate during a fresh dwell
- where: src/react/stories/Throttling.stories.tsx:175 (BounceDemo)
- scenario: Click Bounce with the default 150ms dwell. The pending banner can paint with “gate opens in 0ms” because the countdown starts at zero and takes its first reading 16ms after the effect starts.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first countdown sample is delayed
- confidence: likely

## Keyboard users cannot switch away from the selected tear-out tab
- where: src/react/stories/TearOut.stories.tsx:147 (PanelStack)
- scenario: Tab to Layers, the one tab in the tab order, and press Right Arrow. The tablist never transfers focus or selection to Channels. Pressing Tab leaves the strip, so Channels and Paths cannot be selected by keyboard.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: roving tab index has no keyboard handler
- confidence: sure

## The tear-out caption promises the cursor position even when the panel must be clamped
- where: src/react/stories/TearOut.stories.tsx:238 (TearOut)
- scenario: With body sizing selected, release a tab halfway down the canvas. The 450px panel must fit within the 480px studio, so its top lands 30px from the top of the studio even though the caption says it floats where released.
- evidence: read
- severity: low
- fix:
- size: line
- cause: caption omits viewport clamping
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 7 findings, files read: 4 -->
