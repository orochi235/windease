## Playground Add Panel bypasses the grid's row and column capacity
- where: src/react/stories/Playground.stories.tsx:47 (zoneFull)
- scenario: Leave Main at cols=2 and set maxRows=1 with its two seeded panels. A drop into Main is refused by the grid's capacity check, but + Panel → Main stays enabled and registers panel-3. The new panel has no placement and appears only in the snapshot or after room opens. The add button should recognize the same full grid as the drop path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: toolbar admission checks only maxItems
- confidence: sure

## Desktop page shortcuts lose their keyboard scope when the focused window disappears
- where: src/react/stories/Pages.stories.tsx:67 (PageBar)
- scenario: On desktop 3, focus the Notes window wrapper and press Page Down to reach the initially empty desktop 4. The command removes the focused wrapper. There is no window on desktop 4 to take focus, so focus goes to the document and the next Page Up never reaches the story's scoped key handler. Focus should stay on a persistent control in the story so Page Up can return to desktop 3.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the shortcut switches pages without handing off focus
- confidence: likely

## Adding a third Dock tool can clip its Pin and Close controls
- where: src/react/stories/Playground.stories.tsx:151 (PlaygroundPanel)
- scenario: Move the horizontal gutter to Home so the Main/Dock column is 230px wide, then click + Tool → Dock once. Dock now divides at most 206px among three tool panes. At least one title has at most 69px for its padding, text, gap, and two action buttons. Those elements cannot shrink to fit, so the panel clips the actions at its right edge. The controls should remain reachable after the toolbar adds a tool at the supported gutter minimum.
- evidence: read
- severity: medium
- fix: src/react/stories/playground.css
- size: function
- cause: fixed-width title actions in a strip without pane width floors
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
