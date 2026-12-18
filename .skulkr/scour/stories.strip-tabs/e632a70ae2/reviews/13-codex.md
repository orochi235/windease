## Changing the fallback control resets every tab and drop in progress
- where: src/react/stories/TabStack.stories.tsx:342 (ShowAndFallback)
- scenario: Drop Notes into Docs, hide LICENSE or close another tab, then switch the Ladle fallback control from next to prev. The story replaces the store with the seed tree and remounts its provider. Notes returns to the outer row, LICENSE becomes active again, and closed tabs return. A fallback change should affect the next departure in the existing stack.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: policy argument keys store construction and provider identity
- confidence: sure

## Switching the tab band style or edge discards panes added in the story
- where: src/react/stories/TabStack.stories.tsx:517 (TabsAndSide)
- scenario: Add Extra 1 to the top stacked band, then choose the bottom edge or strip style. The new store contains only the three seed panes. Extra 1 disappears while the surviving counter makes the next added pane Extra 2. Band configuration should reposition the existing panes and preserve the selected tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presentation arguments recreate the store
- confidence: sure

## The Firefox Properties map leaves sticky panes at their pre-scroll positions
- where: src/react/stories/StrategyMap.tsx:104 (mapTree)
- scenario: In the 100-tab Firefox preset, scroll the strip far right. The live strip keeps its pinned group at the leading edge of the visible tabs. The live map only reads unscrolled placements and subscribes to store changes, so the pinned group stays beside the first tabs and the map gives no indication of its position over the currently exposed tabs.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx, src/react/stories/presetCode.tsx
- size: design
- cause: map projects raw placements without presentation inputs
- confidence: sure

## Removing the last pane drops keyboard focus out of the policy board
- where: src/react/stories/SuccessorPolicy.stories.tsx:80 (Pane)
- scenario: Hide Home in the custom board, then use the keyboard to close its other panes. Closing the last pane explicitly focuses its departing wrapper before destroying it. With no successor in this store, focus leaves the board and its “focused: (nobody)” status remains unreachable by focus. A stable focus target on the board would let a keyboard user reach the empty result and continue from that location.
- evidence: read
- severity: low
- fix:
- size: function
- cause: departure actions only target the pane being removed
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 4 findings, files read: 4 -->
