## The move comparison describes a three-pane move even when the chosen run includes Echo
- where: src/react/stories/MoveNodes.stories.tsx:299 (OneBatchVersusALoop)
- scenario: Check Echo alongside the three preselected source panes and press both move buttons. Echo joins both runs and ends up at the front of the dock in the loop (`echo charlie bravo alpha`). The instructions still say the loop produces `charlie bravo alpha` and attribute the batch order to preserving one source order. The explanation should identify its default-selection prerequisite and describe what selecting a dock pane adds.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed explanation for editable selection
- confidence: sure

## The flowed grid seeds two cards with fixed cells that override drag order
- where: src/react/stories/PagedGrid.stories.tsx:81 (makeBoard)
- scenario: Open Flowed Drop and switch to page 2. Move `room-2` before `room-1` using an insertion drop. Reordering clears the moved card's cell, while `room-1` still reserves the upper-left cell. The grid draws `room-1` first despite the new order. The flowed demo should place both seed cards by order, as its hint describes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: assigned-mode cell fixtures shared with flowed mode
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
src/react/stories/Pages.stories.tsx

<!-- done: 2 findings, files read: 10 -->
