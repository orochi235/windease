## The layout map renders hidden roots as visible
- where: src/react/stories/StrategyMap.tsx:59 (mapTree)
- scenario: Supply a StrategyMap for a strip root with visible child records, then hide the root with store.hideNode(rootId) while the Properties view stays mounted. The subscription redraws the root and still runs layout for its children, so the diagram continues to show the hidden board. The live Container suppresses the entire root and its contents.
- evidence: read
- severity: low
- fix: src/react/stories/StrategyMap.tsx
- size: line
- cause: the recursive entry point checks record existence but skips root lifecycle
- confidence: sure

## One Justify row selection publishes a series of mixed presets
- where: src/react/stories/Strip.stories.tsx:247 (setJustifyRow)
- scenario: Switch from capped to shares around docs. After the first placement event, Inbox has its new share, Docs still has its 160px cap and lacks the 256px placement, and Music still has its old cap. Store listeners can read that mixed row because each setter commits separately. A row selection should publish one complete preset, with both outer shares and the center fixed width visible together.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: line
- cause: composite preset update lacks a transaction
- confidence: sure

## Adding the last stacked pane drops keyboard focus
- where: src/react/stories/TabStack.stories.tsx:572 (TabsAndSide)
- scenario: In the default top-stacked story, Tab to Add a pane and press Enter four times to reach seven panes. The last activation disables the focused button and leaves no focus destination, so keyboard users lose their place when they reach capacity. Keep the control focusable while announcing that it is unavailable, or move focus to the tablist when capacity is reached.
- evidence: read
- severity: low
- fix: src/react/stories/TabStack.stories.tsx
- size: line
- cause: a focused native button is disabled without focus management
- confidence: sure

## The focus successor comparison puts the custom controls off-screen on narrow viewports
- where: src/react/stories/SuccessorPolicy.stories.tsx:149 (SendingFocusHome)
- scenario: Open the story at a 768px viewport. Each board has a fixed 460px layout plus its frame, and the outer row never wraps. Custom Close Bravo, which the instructions ask the reader to compare with Built-in Close Bravo, is beyond the right edge and requires horizontal page scrolling. The sibling focus navigation comparison already folds its boards into a vertical layout at this width.
- evidence: read
- severity: low
- fix: src/react/stories/SuccessorPolicy.stories.tsx, src/react/stories/policies.css
- size: line
- cause: fixed-width comparison boards in a nonwrapping flex row
- confidence: sure

## The Launchpad map lays out icons in space occupied by group headers
- where: src/react/stories/StrategyMap.tsx:79 (mapTree)
- scenario: Open Launchpad Overflow in the grid story and inspect Properties. The live page Container is below the “Launchpad, 40 apps” group title and distributes its rows over the remaining height. The map starts layout at the top of the group and gives the page strategy the full group height, so the icon rows and space reserved for page controls are drawn at different positions. The same omission affects the Dock group's title.
- evidence: read
- severity: low
- fix: src/react/stories/StrategyMap.tsx, src/react/stories/ExoticGrid.stories.tsx
- size: function
- cause: map content insets omit ordinary grid group chrome
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 5 findings, files read: 4 -->
