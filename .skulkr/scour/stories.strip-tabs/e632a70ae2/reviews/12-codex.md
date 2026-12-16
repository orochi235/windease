## The Properties map lays out nested grid panes inside their title bars
- where: src/react/stories/StrategyMap.tsx:66 (mapTree)
- scenario: Open Properties in Exotic Grid with a nested group. The map uses the group's entire outer rect as the nested grid's viewport and starts its children at the outer origin. GroupFrame mounts the actual Container in a separate body below the title, so the map puts tiles too high and gives the nested grid more height than it has on screen.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticGrid.stories.tsx, src/react/stories/presetCode.tsx
- size: design
- cause: parent placement substituted for child viewport
- confidence: sure

## Focus successor buttons expose repeated symbol-only names
- where: src/react/stories/SuccessorPolicy.stories.tsx:87 (Pane)
- scenario: Open a screen reader's buttons list in Sending Focus Home. Every hide button has the same dash name and every destroy button has the same cross name. The title supplies a generic tooltip without the pane name, so the list cannot identify which button hides or destroys Bravo.
- evidence: read
- severity: low
- fix:
- size: line
- cause: action and pane omitted from accessible name
- confidence: sure

## The Strip Zoom tab controls point to panels that do not exist
- where: src/react/stories/Strip.stories.tsx:471 (ZoomStackTabs)
- scenario: Switch Zoom to stack with zoom set to none. Editor and Logs expose aria-controls IDs, but Container only mounts the selected Shell panel. The other two ID references cannot resolve until those tabs are selected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: panel references emitted for unmounted content
- confidence: sure

## Tabs and Side allows stacked side bars to hide the panel content
- where: src/react/stories/TabStack.stories.tsx:480 (TabsAndSide)
- scenario: Choose stacked tabs on the left or right and click Add a pane until disabled. The story allows 26 bars of 24px in a nominal 644px width, leaving at most 20px for the selected panel. Its title alone has 24px of horizontal padding, and the panel clips overflow, so the title and body become unreadable while the story still shows the pane as selected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: side capacity reserves no space for the body
- confidence: sure

## The Tab Stack stories emit broken panel references for inactive tabs
- where: src/react/stories/TabStack.stories.tsx:120 (TabStrip), src/react/stories/TabStack.stories.tsx:437 (BandTabs)
- scenario: Open Show And Fallback with LICENSE selected or Tabs and Side with Editor selected. The inactive tabs expose aria-controls with their own panel IDs, but Container drops unplaced pane chrome, so assistive technology cannot resolve those relationships.
- evidence: read
- severity: low
- fix:
- size: function
- cause: panel references emitted for unmounted content
- confidence: sure

## Stack On Drop can instruct the reader to drop next to an unavailable pane
- where: src/react/stories/TabStack.stories.tsx:191 (StackOnDrop)
- scenario: Follow the first paragraph by dropping Editor onto Console. The next paragraph says to drag the active pane out to Console's right edge, but Console now belongs to the stack and has no separate edge in the root row. The prose needs to leave Console outside the initial stack or direct the user to the remaining root pane.
- evidence: read
- severity: low
- fix:
- size: line
- cause: walkthrough assumes an unstated starting pair
- confidence: sure

## The custom successor policy selects Home after Home is hidden
- where: src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)
- scenario: Hide Home on the Custom board, then close Bravo. canFocus checks for a focus capability, which Home retains while hidden. The policy returns Home even though it cannot receive successor focus. The store rejects the answer and traces an unusable policy result before falling back to Charlie. The example should defer directly when Home is hidden.
- evidence: read
- severity: low
- fix:
- size: line
- cause: focus capability used as a visibility check
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 7 findings, files read: 4 -->
