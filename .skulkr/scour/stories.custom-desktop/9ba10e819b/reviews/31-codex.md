## Canceling one custom seam can undo a resize made on the other seam
- where: src/react/stories/CustomSeam.stories.tsx:255 (GripSeam)
- scenario: Hold the Files–Editor grip with the mouse, Tab to the Editor–Terminal grip, and press Right to grow Editor and shrink Terminal. Escape cancels the mouse drag and restores the whole row from the first grip's snapshot, undoing the other grip's keyboard resize too. The keyboard resize should survive, or the row should refuse it while the mouse gesture owns the shared pane.
- evidence: read
- severity: medium
- size: function
- cause: independent gestures restore a shared pane from an unconditional snapshot
- confidence: sure

## Returning to a covered counter can leave its window behind the covering window
- where: src/react/stories/Desktop.stories.tsx:511 (RaiseDesktop)
- scenario: In click mode, Tab to win-1's covered counter so the FocusProvider focuses and raises win-1. Click win-3's exposed body to put win-3 on top again, then Tab back to win-1's counter. The click raises win-3, but the capture handler suppresses focus from its pane wrapper and leaves win-1 focused in the store. The FocusProvider skips focusing the same store node when the counter gets DOM focus again, so the counter stays covered despite the story's promise that tabbing to it raises its window.
- evidence: read
- severity: medium
- size: function
- cause: the covered-counter raise depends on a change of store focus
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeContainer.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 2 findings, files read: 6 -->
