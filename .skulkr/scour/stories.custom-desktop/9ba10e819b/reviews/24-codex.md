## Pan and zoom stay blocked after a resize loses pointer capture
- where: src/react/stories/Desktop.stories.tsx:663 (FitDesktop)
- scenario: In Fit's Pan mode, hold a strip seam and lose its pointer capture while the button is still down → the resize session cancels, but the frame keeps discarding wheel input until a later release or cancellation. The frame tracks a second PointerSession without capturing the handle, so that session ignores lostpointercapture and retains its entry in heldHandles. Wheel gestures should resume when the resize ends.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the wheel gate tracks a parallel pointer session with a different lifetime
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 1 findings, files read: 5 -->
