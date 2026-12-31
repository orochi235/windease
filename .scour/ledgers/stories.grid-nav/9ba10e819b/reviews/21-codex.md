## Keyboard moves let the comparison boards start from different orders
- where: src/react/stories/MoveNodes.stories.tsx:264 (OneBatchVersusALoop)
- scenario: Tab to the Alpha pane wrapper on the loop board and press Shift+Down. FocusProvider reorders Alpha past Bravo on that board. The batch board still has Alpha before Bravo, and neither moved flag records the keyboard operation. Pressing the two move buttons now compares different starting orders, so the result no longer isolates the difference between looping and batching.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent keyboard rearrangement is enabled on the comparison boards
- confidence: sure

## Flowed grid accepts card drops on its page-switch buttons
- where: src/react/stories/PagedGrid.stories.tsx:139 (DropBoard)
- scenario: In Flowed Drop, switch to page 2, then drag new-1 from the inbox onto the Page 1 button and release. The flowed pager returns null from cellAt, which bypasses strict cell rejection and lets the ordinary insertion resolver accept the drop over the switcher. The click handler only cancels when a page button is activated. Releasing the card on a page button should leave it in the inbox.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no switcher hit-test on the flowed insertion path
- confidence: sure

## Assigned cell coordinates survive in the flowed reorder demo
- where: src/react/stories/PagedGrid.stories.tsx:81 (makeBoard)
- scenario: Open Flowed Drop and switch to page 2. Drag room-1 into the insertion area after room-2. room-2 still reserves column 2, row 1, so room-1 fills the first open cell at the top left even though it now follows room-2 in the order. The flowed demo should seed cards that follow the child order on screen.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flowed and assigned modes share explicit cell seeds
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
<!-- done: 3 findings, files read: 10 -->
