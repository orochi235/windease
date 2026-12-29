## Canceling one custom seam drag overwrites a second drag's resize
- where: src/react/stories/CustomSeam.stories.tsx:234 (GripSeam)
- scenario: Hold the Files–Editor seam with one finger, then use a second finger on the Editor–Terminal seam. The second grip starts its own session and resizes Editor. Cancel the first pointer while the second stays down and the first grip restores its original Editor width over the second grip's write. The shared pane should have only one active resize owner.
- evidence: read
- severity: medium
- size: function
- cause: pointer ownership is per grip while adjacent grips share a pane
- confidence: sure

## The custom seam omits the resize completion event
- where: src/react/stories/CustomSeam.stories.tsx:163 (GripSeam)
- scenario: Drag Files–Editor 30px and release without arming a close, or press and release an arrow key on that seam. The pane sizes commit, but a host listening for the documented seam.resized event receives nothing. The custom renderer only dispatches layout changes and signals paint state.
- evidence: read
- severity: low
- size: function
- cause: resize reporting is implemented by the replaced built-in handle
- confidence: sure

## Tabbing back to a covered counter can leave it covered
- where: src/react/stories/Desktop.stories.tsx:511 (RaiseDesktop)
- scenario: In click mode, Tab to the covered win-1 counter so it raises and becomes the store's focused window. Click win-3's exposed counter so win-3 covers win-1 again. Tab back via the uncovered win-2 counter. The capture handler suppresses focus updates for both intervening controls, so FocusProvider still sees win-1 as focused and skips the raise when real focus returns to its covered counter.
- evidence: read
- severity: medium
- size: function
- cause: the covered-control exception relies on a stale store focus id
- confidence: sure

## Interrupted affordance presses leave entries in the pan frame's pointer map
- where: src/react/stories/Desktop.stories.tsx:663 (FitFrame)
- scenario: In pan mode, start a touch resize and switch away from the browser before releasing. The pointer session ends on window blur and releases capture. If the finger lifts outside the document, the frame receives neither of the events it uses to delete the entry. The mounted frame retains the element and accumulates entries when the sequence repeats with new touch pointer IDs.
- evidence: read
- severity: low
- size: function
- cause: pointer tracking omits capture loss and window blur
- confidence: likely

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeContainer.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 4 findings, files read: 6 -->
