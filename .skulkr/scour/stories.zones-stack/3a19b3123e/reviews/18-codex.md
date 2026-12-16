## Adding panels to Main bypasses the grid's configured capacity
- where: src/react/stories/Playground.stories.tsx:212 (addPanel)
- scenario: Set Main's maxItems to 2 with both initial panels present, then click “+ Panel → Main” → the story registers and shows a third node in the store, but the grid leaves it unplaced and the button keeps adding more invisible panels. An arrival dragged into the same full grid is refused, and adding a widget to a full Sidebar is disabled. The Main add control should honor its destination's capacity as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capacity guard applies only to Sidebar
- confidence: sure

## On phones the paged grid squeezes inbox cards below their drag handles
- where: src/react/stories/PagedGrid.stories.tsx:57 (makeBoard)
- scenario: At the story's phone breakpoint, move the six cards from page 1 into the inbox. The inbox accepts all eight cards, but its 144 px shell leaves under 9 px per card after padding and gaps. Each card clips its 24 px title bar, leaving the cards without legible names or usable touch grips for dragging them back to the board.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: function
- cause: fixed-height inbox squeezes an uncapped strip below its grip height
- confidence: sure

## Playground lets the outer gutter collapse either zone's controls horizontally
- where: src/react/stories/Playground.stories.tsx:69 (makeStore)
- scenario: Drag the outer vertical gutter to the far right → Sidebar approaches zero width because its default horizontal floor is zero. Its capacity field and lock switches sit at the canvas edge and become unusable. Dragging the gutter left likewise collapses the Main and Dock column because their floors constrain height only. The zones need horizontal floors that keep their controls operable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: control-bearing panes lack horizontal sizing floors
- confidence: sure

## Page shortcuts lose their scope when the focused pane leaves the page
- where: src/react/stories/Pages.stories.tsx:67 (PageBar)
- scenario: Focus a window on the first desktop, then press Page Down twice → the first press switches pages and removes the focused window's wrapper. The story leaves focus on the document outside its shortcut scope, so the second press no longer switches desktops. The page turn should preserve focus inside the story when the focused pane is removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page turn does not hand off focus from the outgoing pane
- confidence: sure

## Files read

src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx
src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 4 findings, files read: 10 -->
