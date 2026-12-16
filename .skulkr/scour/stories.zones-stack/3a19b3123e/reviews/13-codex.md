## The Pocket readout identifies the wrong outline
- where: src/react/stories/Pack.stories.tsx:321 (PocketOverlay)
- scenario: Open Pocket with its default settings. When the pocket is populated, the readout identifies it by a dashed outline. The pocket element has a solid border, while the dashed outline marks the entire viewport, so following the readout identifies the wrong region.
- evidence: read
- severity: low
- fix: src/react/stories/pack.css
- size: line
- cause: pocket border style and readout disagree
- confidence: sure

## Page shortcuts stop working immediately after adding a tile
- where: src/react/stories/Pages.stories.tsx:267 (Flowed)
- scenario: On page 1, click Add a tile, then press Page Down as the story instructs. Focus remains on the button, which is outside the section where PageBar listens for keydown, so the displayed page stays at 1.
- evidence: read
- severity: low
- fix: src/react/stories/Pages.stories.tsx
- size: function
- cause: shortcut scope excludes a story control
- confidence: sure

## The Dock height floor can leave no space for its drop area
- where: src/react/stories/Playground.stories.tsx:42 (DOCK_MIN_HEIGHT)
- scenario: Use a short viewport or resize the Main–Dock gutter to give Dock its 80 px minimum. Dock still renders a title, three checkbox rows, gaps, and padding. On ordinary browser control sizing this consumes the pane height, leaving no usable space after the inner strip's 12 px cross-axis padding for tool chrome or drops.
- evidence: read
- severity: medium
- fix: src/react/stories/Playground.stories.tsx, src/react/stories/playground.css
- size: function
- cause: pane floor omits the controls and minimum usable drop extent
- confidence: likely

## The parallel zones cannot both be reached during a drag on a narrow phone
- where: src/react/stories/ParallelZonesDnd.stories.tsx:126 (DragBetween)
- scenario: Open the story at 360 px wide and try the advertised left-to-right drag. The fixed 720 px row places the right zone 368 px from the row's start. Starting a touch drag claims the swipe and the story enables no edge scrolling, so the user cannot pan from the visible left zone to the destination during the gesture.
- evidence: read
- severity: medium
- fix: src/react/stories/parallel-zones-dnd.css
- size: function
- cause: fixed-width side-by-side drop targets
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

<!-- done: 4 findings, files read: 10 -->
