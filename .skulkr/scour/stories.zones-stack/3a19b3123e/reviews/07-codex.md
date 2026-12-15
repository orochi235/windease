## Packed Boxes silently ignores the column width control when a column count is set
- where: src/react/stories/Pack.stories.tsx:138 (PackedBoxes)
- scenario: Select Column, set cols to 3, then move columnWidth from 0 to 200. Ladle accepts and displays the new width, but the story sends only cols to the strategy and rebuilds the same layout. The controls should make the two sizing modes exclusive so the displayed settings agree with the configuration being demonstrated.
- evidence: read
- severity: low
- size: design
- cause: independent controls for mutually exclusive options
- confidence: sure

## Flowed can reorder a tile against the previous page after Page Down during a drag
- where: src/react/stories/Pages.stories.tsx:54 (PageBar)
- scenario: On page 1, drag tile 2 over tile 1 until the insertion preview appears. Keep the pointer down, press Page Down, and release over the first tile on page 2. PageBar switches pages while the preview is active. The target retains the pre-preview rectangles from page 1, so beforeTileUnder resolves the release against tile 1 and moves tile 2 to the front of page 1. The displayed page and the page used to resolve the drop should agree.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: page switch leaves preview hit geometry stale
- confidence: sure

## Playground's icon buttons expose glyph names instead of their actions
- where: src/react/stories/Playground.stories.tsx:135 (PlaygroundPanel)
- scenario: Navigate to a panel's pin button using a screen reader, then activate it. The pushpin glyph supplies the button's accessible name both before and after activation. The changing Pin/Unpin title is only a fallback name, and the button has no pressed state. The close button similarly exposes the multiplication-style glyph as its name. The accessible name should identify the action, and the pin control should convey whether the panel is pinned.
- evidence: read
- severity: low
- size: line
- cause: icon content overrides tooltip names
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
