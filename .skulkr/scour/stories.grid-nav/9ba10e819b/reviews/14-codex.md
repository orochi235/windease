## The periodic table keeps showing a cell refusal after the user edits the request
- where: src/react/stories/Grid.stories.tsx:437 (PeriodicTable)
- scenario: Drag Oxygen into flow, then submit Hydrogen at column 1, row 0 to trigger the refusal. Change the column field to an empty cell. The form still says that cell contains a flowing element because the message tracks the previous coordinates. Clear the message when the request is edited or identify the rejected coordinates in the message.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: function
- cause: refusal status outlives the form values it describes
- confidence: sure

## The move comparison keeps a stale lock error after the selection changes
- where: src/react/stories/MoveNodes.stories.tsx:134 (Board)
- scenario: Lock Charlie and press both Move buttons. Then uncheck Charlie in either board. Both boards accept the new shared selection, which contains only unlocked Alpha and Bravo, but both still display Charlie's lock error until each board is run again. The selection change should clear the obsolete errors or the errors should identify the previous attempt.
- evidence: read
- severity: low
- fix: src/react/stories/MoveNodes.stories.tsx
- size: function
- cause: errors are reset on execution only
- confidence: sure

## Files read

src/react/stories/Grid.stories.tsx
src/react/stories/HandPreview.stories.tsx
src/react/stories/Justified.stories.tsx
src/react/stories/KeyboardMove.stories.tsx
src/react/stories/MoveNodes.stories.tsx
src/react/stories/NavigationPolicy.stories.tsx
src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx

<!-- done: 2 findings, files read: 9 -->
