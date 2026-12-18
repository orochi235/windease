## Playground can add a Main panel that the grid immediately withholds
- where: src/react/stories/Playground.stories.tsx:47 (zoneFull)
- scenario: Leave Main's default cols at 2 and set maxRows to 1. The two seeded panels already occupy the entire grid, so a drag from Sidebar is refused, but + Panel → Main stays enabled. Clicking it registers and shows a third panel that the grid withholds. The add button should respect the same capacity as a drop.
- evidence: read
- severity: medium
- fix: src/react/stories/Playground.stories.tsx
- size: function
- cause: add guard ignores grid dimension limits
- confidence: sure

## Rotating a narrow Pack box clips its dimension label
- where: src/react/stories/Pack.stories.tsx:223 (PackedBoxes)
- scenario: Set Shelf, width 320, gap 8 and rotate on with the default unsorted order. The 200×150 box starts the second row, where the shelf turns the following 90×30 box to 30×90. The full-width title uses 20px of horizontal padding inside the bordered 30px box, and the panel clips its unbroken 90×30 label. The box should still show both dimensions when turned.
- evidence: read
- severity: low
- fix: src/react/stories/Pack.stories.tsx, src/react/stories/pack.css
- size: function
- cause: fixed title padding on rotated narrow boxes
- confidence: sure

## Changing desktops from a focused window drops focus outside the shortcut scope
- where: src/react/stories/Pages.stories.tsx:73 (PageBar)
- scenario: In Desktops, Tab to the mail window's pane and press Page Down. Page 2 appears and the mail pane becomes inert. The handler leaves focus on that departing pane, so the browser drops focus to the document and a second Page Down no longer reaches the story's listener. Focus should stay inside the story so the same shortcut can reach Page 3.
- evidence: read
- severity: medium
- fix: src/react/stories/Pages.stories.tsx
- size: function
- cause: page shortcut leaves focus on withheld content
- confidence: likely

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
<!-- done: 3 findings, files read: 10 -->
