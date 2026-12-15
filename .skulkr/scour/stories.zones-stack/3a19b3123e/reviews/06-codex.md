## The column-width control silently stops working once a column count is set
- where: src/react/stories/Pack.stories.tsx:138 (PackedBoxes)
- scenario: Select Column, set cols to 3, then move the columnWidth slider from 0 to 120 → the controls display 120 and the store is rebuilt, but the config still contains only cols. The controls should communicate the exclusive sizing modes or switch modes when the user changes the width.
- evidence: read
- severity: low
- size: function
- cause: both exclusive inputs stay active while cols takes precedence
- confidence: sure

## Changing pages during a flowed-tile drag leaves the drop targeting the old page
- where: src/react/stories/Pages.stories.tsx:46 (PageBar)
- scenario: On Flowed, drag tile 1 within page 1 until the reorder preview appears, then press Page Down without releasing the pointer. PageBar advances the page while the drag remains active. The target keeps its cached page-1 rectangles for the displaced preview, so dropping on a tile drawn on page 2 can resolve to a seam on page 1. Changing pages needs to invalidate that preview before the next hit-test, or end the active gesture.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: page command changes the displayed children under an active reorder preview
- confidence: likely

## Adding a widget to a full sidebar registers a widget with no visible result
- where: src/react/stories/Playground.stories.tsx:184 (addPanel)
- scenario: Set sidebar maxItems to 2 with both seeded widgets visible, then click + Widget → Sidebar twice. Both registrations succeed and advance the counter while the strip withholds them. Raising maxItems to 4 makes both apparently ineffective clicks take effect. The add control should either refuse the additions or make the queued widgets visible in the UI.
- evidence: read
- severity: low
- size: function
- cause: toolbar adds bypass the capacity check and give no feedback about unplaced children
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
<!-- done: 3 findings, files read: 10 -->
