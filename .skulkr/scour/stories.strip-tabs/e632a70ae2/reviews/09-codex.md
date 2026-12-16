## Home-on-destroy returns a hidden pane as the successor
- where: src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)
- scenario: On the custom board, hide Home and then close Bravo → the policy returns Home because its focus capability survives hiding. The store rejects that answer and uses its built-in successor, emitting the trace for an unusable policy result. The example policy should defer explicitly when its destination is hidden, just as it does when Home has been destroyed.
- evidence: read
- severity: low
- size: line
- cause: capability check used as visibility check
- confidence: sure

## Stack zoom tabs point at panels that are absent
- where: src/react/stories/Strip.stories.tsx:471 (ZoomStackTabs)
- scenario: Switch the Zoom story to stack without zooming → the unselected Editor and Logs tabs have aria-controls IDs for panels that Container omits from the DOM. The example should only publish relationships to panels that exist, or retain hidden panel elements for the unselected tabs.
- evidence: read
- severity: low
- size: function
- cause: unconditional ARIA references to conditionally mounted panels
- confidence: sure

## Dropping into Docs previews a different body from the selected tab
- where: src/react/stories/TabStack.stories.tsx:313 (ShowAndFallback)
- scenario: Drag Notes over the Docs stack and pause before dropping → the layout preview selects the incoming pane and replaces the LICENSE body with an incoming placeholder. TabStrip is a sibling of the stack Container, so its useStack call cannot see that preview and still marks LICENSE selected. Put the tab strip in the stack layout scope so it can reflect the preview selection.
- evidence: read
- severity: low
- size: line
- cause: tab strip rendered outside its layout scope
- confidence: sure

## Tab stack buttons reference absent panels
- where: src/react/stories/TabStack.stories.tsx:120 (TabStrip), src/react/stories/TabStack.stories.tsx:437 (BandTabs)
- scenario: Open Tabs and Side with Editor selected, or create an Editor and Preview stack via Stack on Drop → inactive tab buttons advertise aria-controls IDs for tabpanels that Container does not mount. The IDs should resolve, or the buttons should omit the references while the panels are absent.
- evidence: read
- severity: low
- size: function
- cause: unconditional ARIA references to conditionally mounted panels
- confidence: sure

## Side-by-side title bars can reduce the pane to a 20px sliver
- where: src/react/stories/TabStack.stories.tsx:479 (TabsAndSide)
- scenario: Set tabs to stacked and side to left or right, then add 23 panes to the initial three → the story allows 26 bars to take 624px of the 644px available width. The 20px body cannot even fit its title's 24px horizontal padding, so the selected pane's content is clipped. The side capacity should reserve a usable body width, as the top and bottom capacity already does for height.
- evidence: read
- severity: medium
- size: line
- cause: side capacity reserves no body width
- confidence: sure

## Nested map panes are laid out in the group's outer box
- where: src/react/stories/StrategyMap.tsx:66 (mapTree)
- scenario: Open Sway Workspace's Properties map → the map passes the full parent placement into every nested layout and adds child offsets from its outer edge. The live split and stack groups have a 1px border on each side, and their nested Containers measure the inner content box. The map places descendants over that border and overstates their available size by 2px per level, accumulating across the preset's nested groups.
- evidence: read
- severity: low
- fix: src/react/stories/StrategyMap.tsx, src/react/stories/ExoticTrees.stories.tsx
- size: design
- cause: outer placement reused as the nested viewport
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 6 findings, files read: 4 -->
