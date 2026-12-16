## Page Down stops working after adding a tile with the keyboard
- where: src/react/stories/Pages.stories.tsx:285 (Flowed)
- scenario: Tab to Add a tile and press Enter, then press Page Down to see the next page. Focus stays on the Add button, which sits outside the section where PageBar listens for keydown. The page stays put even though the keyboard shortcut is advertised and the story already has multiple pages.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: add button lies outside the shortcut scope
- confidence: sure

## Sending a window to another desktop drops keyboard focus out of the story
- where: src/react/stories/Pages.stories.tsx:90 (PageSelect)
- scenario: Focus the mail window's page menu and select Page 4 by keyboard. The page patch removes the focused menu with the window. The story does not move focus to a surviving control, so pressing Page Down cannot reach the scoped listener. Focus should stay in the desktop demo so the user can navigate to the window they just moved.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: focused menu unmounts without a focus handoff
- confidence: sure

## The Dock can shrink to its controls and leave no usable tool area
- where: src/react/stories/Playground.stories.tsx:92 (makeStore)
- scenario: At the Main/Dock gutter, shrink Dock to its 80px floor, or open the snapshot on a short viewport that forces both zones to their floors. The Dock shell gives its header and three checkbox rows nonshrinking space before the inner Container receives the remainder. The controls can consume the whole floor at normal font and checkbox sizes, and the strip adds another 12px of vertical padding. The gutter floor should preserve space for the tools and their drop area.
- evidence: read
- severity: medium
- fix: src/react/stories/playground.css
- size: function
- cause: pane floor excludes control and strip space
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
