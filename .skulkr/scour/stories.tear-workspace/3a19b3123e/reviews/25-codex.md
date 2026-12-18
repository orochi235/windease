## Tear Out reverses tab arrow navigation in right-to-left layouts
- where: src/react/stories/TearOut.stories.tsx:289 (PanelStackTabs)
- scenario: Run the story in an RTL document, focus Channels, and press Right Arrow → focus moves to Paths on the left instead of Layers on the right. The flex tab strip follows inherited direction, and the story's drop resolver already reads that direction, but the keyboard handler always uses left-to-right index deltas.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: direction-independent keyboard deltas
- confidence: sure

## Bounce's gate countdown jumps when the system clock changes
- where: src/react/stories/Throttling.stories.tsx:147 (BounceDemo)
- scenario: Start a bounce and let a wall-clock correction move time backward during the hold → the displayed remaining time grows by the correction, even though publication still uses the original monotonic deadline. The publisher's browser clock is performance.timeOrigin plus performance.now(), while the story subtracts Date.now().
- evidence: read
- severity: low
- fix: src/react/stories/Throttling.stories.tsx
- size: line
- cause: mixed clock sources
- confidence: sure

## The body-size shortcut can tear a focused inactive tab into an invisible palette
- where: src/react/stories/TearOut.stories.tsx:276 (PanelStackTabs)
- scenario: Leave Layers selected in body-size mode, press Channels to start a mouse drag, cancel with Escape before releasing, then press Shift+Enter while Channels still has button focus. The cancelled drag suppresses the click that would select Channels. Only Layers has a body placement, so the shortcut moves Channels to the studio without a size. The floating strategy withholds the unsized palette, leaving Channels in the Floating readout with no Dock button or drag chip. Pointer tear already falls back to the drawn body size for an inactive tab.
- evidence: read
- severity: medium
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: shortcut uses only the source tab's placement
- confidence: likely

## Bounce's source example describes coalesced as a count of internal writes
- where: src/react/stories/Throttling.stories.tsx:110 (resolveRows)
- scenario: Follow the example's claim that one showNode alone gives a coalesced count of one → the first show starts an episode at zero. Subsequent transactions that change the node add one each, regardless of how many dirty writes they made. The example gives readers the wrong interpretation of the published payload.
- evidence: read
- severity: low
- fix: src/react/stories/Throttling.stories.tsx
- size: line
- cause: stale explanation of the publisher counter
- confidence: sure

## Files read
src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
src/react/stories/nearestDropRect.ts
<!-- done: 4 findings, files read: 5 -->
