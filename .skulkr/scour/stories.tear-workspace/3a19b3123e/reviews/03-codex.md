## The tear-size control updates the caption but leaves the original tear size in effect
- where: src/react/stories/TearOut.stories.tsx:222 (TearOut)
- scenario: Open the default body-size story, switch to fixed, and tear a tab onto the canvas. The caption promises a 240×200 palette, but the drag engine still uses the original stack body size. Provider captures its store on mount and the story never remounts it when size changes.
- evidence: read
- severity: medium
- size: line
- cause: unkeyed Provider retains the original store
- confidence: sure

## Keyboard users cannot select another tab in the tear-out stack
- where: src/react/stories/TearOut.stories.tsx:120 (Tab)
- scenario: Tab into the initial stack and try to select Channels or Paths. Only Layers is in the tab sequence and no arrow-key handler moves focus or activates another tab. Pointer users can select all three.
- evidence: read
- severity: medium
- size: function
- cause: roving tab index without keyboard navigation
- confidence: sure

## Send to main keeps targeting the first focused panel within a root
- where: src/react/stories/Workspace.stories.tsx:155 (FocusedRoot)
- scenario: Click Files, then Outline in the sidebar, then Send to main. The subscription snapshot stays ws-side, so React skips rendering FocusedRoot and its handler still moves Files. It should move Outline, the currently focused panel.
- evidence: read
- severity: medium
- size: function
- cause: subscription tracks root ID while handler captures panel ID
- confidence: sure

## Truth vs Published can miss every period of divergence
- where: src/react/stories/Throttling.stories.tsx:539 (TvpDemo)
- scenario: Keep throttling enabled with the default 150 ms dwell and set churnMs to 1000. Each churn changes truth immediately, but the readout subscribes only to the store's publish notifications. By the next notification the held record has caught up, so the demo never highlights the lag it asks users to watch for.
- evidence: read
- severity: medium
- size: function
- cause: combined truth and published readout listens only for publication
- confidence: sure

## Replay suppresses a transition even with dwell set to zero
- where: src/react/stories/Throttling.stories.tsx:204 (BounceDemo)
- scenario: Enable throttling, set dwellMs to 0, complete a bounce, then click Bounce again. The reset hide and the first show run synchronously and share one queued publish. The reset row is marked suppressed despite the story telling users that every row publishes separately in this mode.
- evidence: read
- severity: low
- size: function
- cause: synchronous replay reset coalesces with the first transition
- confidence: sure

## Bounce retains expired timeout handles until the story unmounts
- where: src/react/stories/Throttling.stories.tsx:209 (BounceDemo)
- scenario: Repeat Bounce and use Clear log between runs. Every completed run still leaves two timeout handles in timers.current, so this list grows throughout the mounted session even with an empty log and no outstanding timeouts.
- evidence: read
- severity: low
- size: function
- cause: fired timeout handles are never removed
- confidence: sure

## Cooper barrel bands extend beyond the barrel silhouette
- where: src/react/stories/board-art.ts:423 (MOTIFS.barrel)
- scenario: A card whose type supplies the Cooper motif draws two bright rectangular bands into the sky on both sides of the barrel. The bands span x=16 to x=84, while the barrel's quadratic sides stay within x=21 to x=79 even at their widest. The accent bands should follow or be clipped to the silhouette they decorate.
- evidence: read
- severity: low
- size: line
- cause: band path is wider than the curved silhouette
- confidence: sure

## The tear-out instructions promise an unclamped drop position
- where: src/react/stories/TearOut.stories.tsx:238 (TearOut)
- scenario: In default body mode, release a tab halfway down the canvas. The story says it floats where you let go, but the nearly full-height palette is clamped upward to fit inside the studio. The existing tear-out browser test deliberately drops near the top to avoid this clamp.
- evidence: read
- severity: low
- size: line
- cause: caption omits the floating layout's bounds clamp
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 8 findings, files read: 4 -->
