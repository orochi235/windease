## React gestures ignore interruptible commits
- where: src/react/useGesture.ts:33 (useGesture)
- scenario: A React host passes interruptibleCommit: true and its commit callback calls cancel when final admission fails. The wrapper never forwards the flag, so Gesture refuses cancellation during commit and release reports a commit.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: line
- cause: option omitted by the live-options adapter
- confidence: sure

## A hidden Suspense subtree can start a gesture through its retained handle
- where: src/react/useGesture.ts:26 (useGesture)
- scenario: A visible component exposes its Gesture to a parent shortcut handler. An urgent update suspends the component and displays the fallback. Layout cleanup cancels any current gesture, but the insertion effect stays connected, so the parent can start, arm, and release a new gesture against the hidden UI.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: function
- cause: admission tracks insertion lifetime while cancellation tracks layout visibility
- confidence: sure

## A zoomed scroll frame shrinks a percentage-sized container's measured viewport
- where: src/react/useContainerLayout.ts:748 (useZoomedScrollFrame)
- scenario: Use a measured Container with scrollRef, style width: '100%', no fixed viewport, and a 0.5 view scale in an 800px wrapper. The clipping frame becomes 400px wide, then the percentage-width inner box resolves against that frame. ResizeObserver reports a 400px layout viewport, so the frame and viewport keep shrinking on subsequent measurements. The layout should keep the original 800px viewport and present it at 400px.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: percentage box sizing resolves against the frame that depends on the box measurement
- confidence: sure

## Replacing the scroller can leave the new scroll origin uncompensated
- where: src/react/useContainerLayout.ts:868 (useOverflowOrigin)
- scenario: A scroll wrapper is replaced by a child-only update while a window extends 60px past the layout's left edge. The old element's detach wakes the binding observer, which switches listeners and records the new element's scrollLeft of 0. The compensation runs only from the hook owner's layout effect, so the new element displays the layout origin 60px farther right until the owner commits again.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: listener attachment and origin compensation use different element-change triggers
- confidence: likely

## Unmount order can rehome a JSX pane that is also being deleted
- where: src/react/useNodeBinding.ts:354 (useNodeBinding)
- scenario: Render a Zone with rehome followed by a sibling Panel with explicit parentId pointing at that Zone. Remove both siblings in one update. The Zone's insertion cleanup runs first, and its JSX ancestry check treats the still-registered Panel as a survivor. The destination gets a move and runs its arrival behavior for the Panel, which the next cleanup immediately unregisters. Reversing the sibling order avoids that move.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: synchronous rehome classifies siblings before the commit's remaining deletions
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 5 findings, files read: 8 -->
