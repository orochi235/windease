## Showing Outline sends keyboard focus to the Sidebar seam
- where: src/react/stories/SeamBury.stories.tsx:208 (HiddenPanes)
- scenario: Hide Outline by pushing the Editor–Outline seam right, then activate Show Outline with Enter. Strip names each seam for its left pane, so there is no `resize-x-hide-outline` handle after Outline returns. The fallback focuses the first separator, between Sidebar and Editor, instead of restoring focus to the Editor–Outline seam.
- evidence: read
- severity: low
- size: function
- cause: restored pane ID treated as a trailing seam ID
- confidence: sure

## Show Sidebar can move keyboard focus offscreen in the turned demo
- where: src/react/stories/SeamBury.stories.tsx:210 (HiddenPanes)
- scenario: In a short viewport, turn the frame a quarter, hide Sidebar, then scroll down to Show Sidebar below the turned frame and activate it with Enter. The restored Sidebar seam is near the top of the frame. The handler focuses it with `preventScroll: true`, so the focused control stays above the viewport and the user loses the visible focus indicator.
- evidence: read
- severity: low
- size: line
- cause: scroll suppressed when returning focus to a distant control
- confidence: sure

## The keyboard instructions omit that End preserves an already armed destroy gesture
- where: src/react/stories/SeamBury.stories.tsx:126 (DestroyOnOvershoot)
- scenario: Follow the instructions to arm Preview with Right Arrow, then press End to go to the far edge without arming. End dispatches an endpoint resize and skips the code that updates the armed victim, so the seam remains armed and Enter still destroys Preview. The instructions should make clear that reaching the endpoint this way does not disarm an existing gesture.
- evidence: read
- severity: low
- size: line
- cause: instructions describe endpoint travel without accounting for the armed state
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 3 findings, files read: 7 -->
