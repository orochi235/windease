## Flowed grid reorders can leave a card visually behind the card it moved ahead of
- where: src/react/stories/PagedGrid.stories.tsx:81 (makeBoard)
- scenario: On page 2 of Flowed Drop, drag room-2 before room-1. The insert moves room-2 ahead in child order and clears its cell. Room-1 still reserves the first cell, so room-2 fills the next open cell and remains visually after room-1. The flowed demo should seed flowing cards so their visible order follows the insertion order.
- evidence: read
- severity: medium
- fix: src/react/stories/PagedGrid.stories.tsx
- size: line
- cause: flowed and assigned modes share explicit cell assignments
- confidence: sure

## Dropping a card on a page button can insert it in Flowed Drop
- where: src/react/stories/PagedGrid.stories.tsx:137 (DropBoard)
- scenario: On the second page of Flowed Drop, drag new-1 from the inbox onto the page switcher and release. The flowed pager returns null from cellAt, so the drop falls through to the insertion resolver and the inbox card can enter the board from the switcher area. The page buttons should reject card drops, as the Pages stories do.
- evidence: read
- severity: low
- fix: src/react/stories/PagedGrid.stories.tsx
- size: function
- cause: flowed insert fallback includes the page switcher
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
