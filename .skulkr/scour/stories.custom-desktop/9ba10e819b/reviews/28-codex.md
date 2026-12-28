## Canceling one custom seam drag undoes changes committed on the other seam
- where: src/react/stories/CustomSeam.stories.tsx:255 (GripSeam)
- scenario: Hold the Files–Editor seam with one finger. Use a second finger to resize at the Editor–Terminal seam and release it. Press Escape with the first finger still down. The first drag restores its capture of the entire row, wiping out the second resize even if the first finger never moved. Cancel should roll back only the canceled drag's writes.
- evidence: read
- severity: medium
- size: function
- cause: independent seam sessions restore a shared row snapshot
- confidence: sure

## A covered counter only raises its window the first time it receives focus
- where: src/react/stories/Desktop.stories.tsx:523 (RaiseDesktop)
- scenario: In click mode, focus the win-1 wrapper and Tab to its covered counter. This raises win-1 and sets the model focus to it. Click the exposed title of win-3 to bring it back over that counter, then return to the win-1 wrapper and Tab again. The focus handler lets the second covered focus event through, but the FocusProvider skips focusing a node that already holds model focus. The focused counter stays covered even though the story promises to raise it.
- evidence: read
- severity: medium
- size: function
- cause: selective focus forwarding leaves stale model focus after a click raise
- confidence: sure

## A custom seam drag keeps a screen-space offset after horizontal scrolling
- where: src/react/stories/CustomSeam.stories.tsx:228 (GripSeam)
- scenario: Open the fixed-width story in a viewport narrow enough to scroll horizontally. Hold a seam with the mouse, scroll the story sideways with a horizontal wheel, then move the pointer again. The seam stays offset from its original grab point because the next resize uses only the change in clientX and misses the movement of the row under the pointer.
- evidence: read
- severity: low
- size: function
- cause: pointer samples use viewport coordinates without tracking the row origin
- confidence: likely

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeContainer.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 3 findings, files read: 6 -->
