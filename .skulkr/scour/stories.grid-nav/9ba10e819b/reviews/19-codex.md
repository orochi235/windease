## The batch comparison allows the selection to change after a failed move
- where: src/react/stories/MoveNodes.stories.tsx:218 (OneBatchVersusALoop)
- scenario: Enable Charlie's lock and run the loop with the default selection. The loop reports a lock error. Uncheck Charlie and run the batch. The batch succeeds while the loop still shows the error from a different selection, so the two results no longer compare the same inputs. The story should hold the selection from the first attempt or invalidate the old result when it changes.
- evidence: read
- severity: low
- fix: src/react/stories/MoveNodes.stories.tsx
- size: function
- cause: selection freezes only after success
- confidence: sure

## The periodic table keeps a refusal notice after the cell inputs change
- where: src/react/stories/Grid.stories.tsx:393 (PeriodicTable)
- scenario: In ordinary drag mode, move Oxygen into flow so it occupies column 1 of row 0. Submit a request to put Hydrogen there, then change the column input to 2. The notice still says "That cell contains a flowing element" even though the cell now selected is empty. The notice should clear when the request changes or identify the previous request explicitly.
- evidence: read
- severity: low
- fix: src/react/stories/Grid.stories.tsx
- size: function
- cause: refusal notice follows store updates only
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
