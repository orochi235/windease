## The Chrome preset opens with its selected tab outside the visible tab strip
- where: src/react/stories/ExoticDesktop.stories.tsx:95 (TabStrip)
- scenario: Open Chrome with 150 tabs. Tab 150 is selected and its page is shown, but the horizontal strip starts at its left edge and the selected tab is far outside the viewport. The story should reveal the selected tab when opening this preset.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: selected tab never scrolled into view on mount
- confidence: sure

## Keyboard closing a Chrome tab drops focus out of the tab strip
- where: src/react/stories/ExoticDesktop.stories.tsx:136 (TabStrip)
- scenario: Focus a Close button and press Enter while other tabs remain. The handler unregisters the tab and removes the focused button. The browser falls back to document focus even though a selected tab is available. Focus should move to a surviving tab so the user can continue operating the strip with the keyboard.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: focused close control removed without a focus handoff
- confidence: sure

## Narrow tree stacks clip tabs that can no longer be clicked or dragged
- where: src/react/stories/ExoticTrees.stories.tsx:75 (TabStrip)
- scenario: Open Golden Layout in a 320px-wide window. The right-hand Chat and Preview stack receives roughly 22% of the frame width. Its tab buttons retain their text widths and the strip hides the excess, leaving Preview clipped or entirely outside the pointer-reachable area. The same thing happens when dropping enough tabs into one stack. The strip should let users reach every tab.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-trees.css
- size: line
- cause: nonshrinking tabs in a clipped strip with no pointer scrolling
- confidence: sure

## Flow mode ignores vertical drag position when the grid wraps to one column
- where: src/react/stories/FlowMode.stories.tsx:32 (makeStore)
- scenario: Narrow the flow-mode story until Alpha through Echo stack in one column. Drag Echo to the left half near the bottom of Charlie. All children share the same horizontal midpoint, so this drop inserts Echo before Alpha, exactly as a drop at Alpha's left half would. The insertion point should follow the visible vertical order in this layout.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the story declares a horizontal drop axis even while CSS owns the arrangement
- confidence: sure

## Dragging an icon within a one-row dock cannot insert it between its neighbors
- where: src/react/stories/ExoticGrid.stories.tsx:51 (GroupFrame)
- scenario: In the iPhone Dock preset, drag the first of three dock icons into the gap between the second and third at their vertical midpoint. The drop goes after both icons. Moving the pointer slightly above the midpoint instead sends it before both. The Dock should use the horizontal gap to insert between the two icons. The Launchpad Dock has the same one-row geometry.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: one-row grid targets inherit the vertical midpoint resolver without supplying a dock-specific axis
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 5 findings, files read: 7 -->
