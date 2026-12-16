## Side stacks admit enough tab bars to make the pane body unreadable
- where: src/react/stories/TabStack.stories.tsx:479 (TabsAndSide)
- scenario: Choose stacked tabs on the left or right and keep clicking Add a pane. The story allows 26 bars across the 644px inner width, leaving the selected pane 20px before the stack border. The pane title and body each have 24px of horizontal padding alone, so the clipped chrome cannot display its content. Stop adding bars while the selected pane still has usable width, as the top and bottom configurations do for height.
- evidence: read
- severity: medium
- size: line
- cause: the horizontal capacity calculation reserves no space for the body
- confidence: sure

## Inactive tabs point to panel IDs that are absent from the DOM
- where: src/react/stories/TabStack.stories.tsx:120 (TabStrip), src/react/stories/TabStack.stories.tsx:437 (BandTabs), src/react/stories/Strip.stories.tsx:471 (ZoomStackTabs)
- scenario: Open Tabs and Side with Editor selected, or switch Strip Zoom to an unzoomed stack. Focusable tab controls are present for the inactive panes, and their aria-controls points at IDs on the pane chrome. Container omits unplaced pane chrome when there are no sizing hints, so the targets are absent until the tabs are selected. Keep stable hidden tabpanel targets for the inactive tabs so their control relationships resolve as selection changes.
- evidence: read
- severity: low
- size: design
- cause: panel IDs are owned by chrome that only mounts for the placed pane
- confidence: sure

## The Windows Start map lays out tiles in space occupied by group chrome
- where: src/react/stories/StrategyMap.tsx:66 (mapTree)
- scenario: Open the Windows 10 Start six-column grid story and select Properties. The map starts the Productivity and Explore tiles at each group's outer corner and computes the grid at the full outer width. The live grid starts below the group heading inside a bordered frame, so its inner viewport is narrower and its tiles start lower. The map should use the inner layout viewport and its offset to show the live tile positions.
- evidence: read
- severity: low
- fix: src/react/stories/StrategyMap.tsx, src/react/stories/ExoticGrid.stories.tsx, src/react/stories/presetCode.tsx
- size: design
- cause: recursion uses the parent-assigned box as the nested content viewport
- confidence: sure

## The sample successor policy nominates Home after Home is hidden
- where: src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)
- scenario: On the custom board, hide Home with its minus button and then close Bravo. Home still has a focus capability, so the example returns Home. The store rejects that unusable answer and falls back to Charlie. The policy should return undefined when its destination is hidden so it explicitly defers in that case.
- evidence: read
- severity: low
- size: line
- cause: a focus capability check accepts hidden panes
- confidence: sure

## Hiding or closing the last tab drops keyboard focus
- where: src/react/stories/TabStack.stories.tsx:268 (ActiveActions)
- scenario: In Show and Fallback, activate Close or Hide from the keyboard until the last visible tab is gone. The readout changes to none and ActiveActions removes the button that held focus, so the browser returns focus to the page body. Move focus to a surviving control or the empty stack when the final action removes its own button.
- evidence: read
- severity: low
- size: function
- cause: the focused action unmounts without a focus handoff
- confidence: sure

## The unstacking instructions can send the user back onto the same stack
- where: src/react/stories/TabStack.stories.tsx:193 (StackOnDrop)
- scenario: Follow the first instruction by dragging Editor onto Console's middle. It forms a stack containing Console and Editor. The next instruction says to drag the active pane near Console's right edge, but Console is now a tab in the same stack and its body may be unplaced. Preview is the standalone pane that can receive the edge drop. Name the initial pair or direct the user to the remaining standalone pane.
- evidence: read
- severity: low
- size: line
- cause: the instructions assume Console was excluded from the first drop
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 6 findings, files read: 4 -->
