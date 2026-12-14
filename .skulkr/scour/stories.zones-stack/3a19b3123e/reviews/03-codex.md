## Snapshot copies a node summary that deserialize rejects
- where: src/react/stories/Playground.stories.tsx:162 (onSnap)
- scenario: Click Snapshot and pass the parsed textarea contents to deserialize as instructed. The output has a nodes summary and roots but lacks the version and full serialized node records, so it cannot be rehydrated.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snapshot button uses a diagnostic projection
- confidence: sure

## Playground grid controls allow mutually exclusive limits
- where: src/react/stories/Playground.stories.tsx:338 (ZoneControls)
- scenario: Set maxRows to 2 and then maxItems to 4 in Main controls. Both values reach the grid config, whose dimension reader throws instead of rendering the grid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent inputs write incompatible config
- confidence: sure

## Pin button throws after pinning is disabled
- where: src/react/stories/Playground.stories.tsx:207 (Playground)
- scenario: Uncheck allowsPinning in Main controls and click Panel 1's pin button. The button still calls setPinned and throws pinning-not-allowed. The pin action should be unavailable while the parent disallows it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin action ignores parent policy
- confidence: sure

## Nested Playground containers omit the resize gutters
- where: src/react/stories/Playground.stories.tsx:171 (Playground)
- scenario: Try to resize the horizontal seam between Main and Dock. Only the root has affordances enabled, so the Main/Dock group has no interactive seam. The sidebar also omits the interactive widget edges described by its setup.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nested containers omit affordances
- confidence: sure

## Story fixtures retain their stores after unmount
- where: src/react/stories/RecursiveSplit.stories.tsx:65 (SplitResize)
- scenario: Open SplitResize and navigate to a story without a store fixture. The window still exposes the previous story's store and snapshot helpers. Playground also leaves its fixture on window, so tests or console commands can act on a store whose story is gone.
- evidence: read
- severity: low
- fix: src/react/stories/Playground.stories.tsx
- size: function
- cause: global fixture effects have no cleanup
- confidence: sure

## Keyboard moves can put five panels in a four-panel zone
- where: src/react/stories/ParallelZonesDnd.stories.tsx:77 (ZoneShell)
- scenario: Move two panels from the left into the right zone, leaving one on the left and four on the right. Dragging the remaining panel right is rejected, but focusing it and pressing Shift+Right moves it into the right zone. The advertised four-panel cap should apply to both gestures.
- evidence: read
- severity: medium
- fix: src/move.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: capacity policy is registered only on the pointer drop target
- confidence: sure

## Dropping on the right half of a launcher tile inserts after it
- where: src/react/stories/Pages.stories.tsx:203 (beforeTileUnder)
- scenario: Drag tile 3 onto the right half of tile 1. The resolver counts tile 1 before the seam and produces the order 1, 3, 2. The story says the drop inserts before the tile under the pointer, which would produce 3, 1, 2.
- evidence: read
- severity: low
- fix:
- size: function
- cause: horizontal midpoint chooses a seam inside the target tile
- confidence: sure

## Current page is communicated only visually
- where: src/react/stories/PageDots.tsx:17 (PageDots)
- scenario: In Desktops or CellDrop, switch to page 2 and navigate the switcher with a screen reader. The current styling and data attribute are on aria-hidden dots, and the interactive buttons still expose only labels such as Page 2 of 4. A screen reader cannot identify the selected page from the switcher.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx, src/layout/page.ts
- size: function
- cause: current-page metadata reaches only the decorative overlay
- confidence: sure

## Playground controls can hide the only way to restore capacity
- where: src/react/stories/Playground.stories.tsx:100 (makeStore)
- scenario: In the sidebar, turn off allowsPinning, drag Widget 1 above Sidebar controls, and set maxItems to 1. The controls now fall outside the placed prefix, so the input for clearing the cap disappears and the story must be reopened to recover.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: capacity controls occupy slots subject to their own limit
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

<!-- done: 9 findings, files read: 10 -->
