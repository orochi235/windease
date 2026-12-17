## React gestures discard the interruptible commit option
- where: src/react/useGesture.ts:34 (useGesture)
- scenario: A React drag adapter passes interruptibleCommit: true and calls gesture.cancel from its commit callback after admission refuses the write. Gesture.cancel sees the option as unset and ignores cancellation, so release reports a commit and onEnd receives "commit" even though the adapter applied nothing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted option in the Gesture adapter
- confidence: sure

## Layout preview keeps the old coordinates when a pointer surface is replaced
- where: src/react/useContainerLayout.ts:324 (useDropContainerLayout)
- scenario: A hook consumer holds a ScreenDropPreview during a drag and swaps a ref-backed pointer surface for a different element at a different screen offset. useElementBinding detects the new surface, but the preview effect depends on the stable ref object and unchanged preview and view. A cursor-sensitive strategy continues to render at coordinates converted through the removed element until a new preview sample arrives.
- evidence: read
- severity: low
- fix:
- size: function
- cause: effect tracks ref identity instead of the bound surface
- confidence: sure

## A zoomed-out scroll frame uses the unscaled flex basis
- where: src/react/useContainerLayout.ts:729 (zoomedScrollFrame)
- scenario: Put a fixed-viewport 600px container in a horizontal flex scroller and give it style={{ flex: '0 0 600px' }}. At scale 0.5 the frame computes a 300px footprint, then applies the original 600px flex basis. The frame still occupies 600px, leaving 300px of scrollable blank space after the rendered container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unscaled flex sizing overrides the computed frame footprint
- confidence: sure

## A recovered pane can inherit a hidden prop that its committed JSX removed
- where: src/react/useNodeBinding.ts:318 (useNodeBinding)
- scenario: Replace a keyed Zone while retaining an explicitly parented Panel after it in JSX, outside any Zone context. In the same update, remove the Panel's hidden={true} prop. The replacement Zone wakes the retained Panel before its insertion effect updates latest, so recovery captures the old hidden lifecycle callback. The recovery queue hides the newly registered pane, and the current unset lifecycle only shows newly mounted panes, leaving this one hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: queued recovery applies props captured before the binding's insertion effect
- confidence: sure

## Resize suppression stays published after its two-frame hold ends
- where: src/react/useSettle.ts:61 (useResizePaintPending)
- scenario: Resize a Container, then leave it idle. The second frame clears a ref without scheduling a render. A child reading the public useLayoutContext still receives settleMs: 0 after the hold has expired, even if the child independently rerenders to animate its own chrome using the container's settle duration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: timer expiry changes a ref without publishing the restored duration
- confidence: sure

## Responsive direction changes can leave generated margins on an authored side
- where: src/react/useContainerLayout.ts:597 (useOverflowExtent)
- scenario: Give a fixed-viewport scrolling container left overflow and style={{ marginInlineStart: 12 }}. Start with inherited LTR direction, then let a viewport media query switch an ancestor to RTL while the fixed box keeps its dimensions. The direction observer sees neither an attribute mutation nor a relevant render, so the hook keeps suppressing the generated left margin after the authored margin has moved to the right. The leftmost panes remain unreachable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: CSS axis tracking only observes ancestor attribute mutations
- confidence: likely

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 6 findings, files read: 8 -->
