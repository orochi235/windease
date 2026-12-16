## Count mode rejects columns that fit at fractional widths
- where: src/react/stories/Pack.stories.tsx:148 (PackedBoxes)
- scenario: Select Column, Count, width 160, gap 8 and count 19. The story forces 18 columns and reports that only 18 fit. Nineteen columns leave 16 pixels after the 18 gaps, so the strategy can use columns 16/19 pixels wide and span them for the demo boxes.
- evidence: read
- severity: low
- fix: e2e/pack.spec.ts
- size: line
- cause: assumes a one-pixel minimum column width
- confidence: sure

## Cards returned to the inbox spill over the board on phones
- where: src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)
- scenario: At a 375px viewport, switch to Page 2 and drag room-2 into the inbox. The responsive inbox stays 144px high. The 60px cards start at y=8, 76 and 144 within it, so the third card paints outside the inbox and into the board's top row. The inbox needs to grow or contain the overflow so every returned card stays reachable in its own zone.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: function
- cause: fixed inbox height with capacity for only the seeded cards
- confidence: sure

## Page buttons leave a drag active after switching pages
- where: src/react/stories/Pages.stories.tsx:278 (Flowed)
- scenario: On page 1, start dragging tile-1, keep the pointer held, then focus the Page 2 button and press Enter with the keyboard. The native affordance switches pages without cancelling the drag. The drag controller keeps the active session even when tile-1's handle unmounts, so moving over a tile on page 2 and releasing can reorder tile-1 into that page. Switching with Page Down in the same state cancels the drag and preserves the order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation wired only to the page shortcut path
- confidence: sure

## Main keeps accepting Add Panel clicks after reaching its grid capacity
- where: src/react/stories/Playground.stories.tsx:212 (Playground.addPanel)
- scenario: Set Main's maxItems to 2 with its two initial panels still present, then click + Panel → Main several times. Every click registers another panel and increments the ID counter, although the grid withholds every new panel and the story shows no feedback. Raising the cap exposes the queued panels. Main should block adds at capacity, as the Sidebar toolbar action does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the add guard covers only the sidebar
- confidence: sure

## The Dock's minimum height leaves no room for its tools
- where: src/react/stories/Playground.stories.tsx:42 (DOCK_MIN_HEIGHT)
- scenario: Resize the Main/Dock gutter until Dock reaches its 80px floor. Dock's non-shrinking ZoneControls still displays its heading and all three checkbox rows, with vertical padding and gaps. Those controls consume the whole allocation, so the flexed inner container has zero height and the tools lose their usable area. The floor needs to leave room for the tools below the controls.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed floor omits the height of Dock's controls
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

<!-- done: 5 findings, files read: 10 -->
