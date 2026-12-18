## The Properties map lays out nested panes over their container chrome
- where: src/react/stories/StrategyMap.tsx:79 (mapTree)
- scenario: Open Properties on the i3 nested-tree preset. The map gives each nested strategy the entire rectangle assigned by its parent. The live Container is mounted inside a wrapper with a 1px border on every side, so its content origin is inset and its available width and height are 2px smaller. The map's child edges and splits therefore diverge from the live layout at every nested level.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticTrees.stories.tsx
- size: function
- cause: nested layout defaults to the outer placement instead of the content box
- confidence: sure

## The Successor Policy comparison puts one board offscreen on narrow viewports
- where: src/react/stories/SuccessorPolicy.stories.tsx:149 (SendingFocusHome)
- scenario: Open the story in a 768px-wide browser. Two fixed 460px boards plus their frame padding and the 24px gap are laid out in a single flex row. Part of the custom board and its close controls sit outside the viewport. The boards should wrap so users can operate both sides of the comparison without horizontal page scrolling.
- evidence: read
- severity: low
- fix: src/react/stories/policies.css
- size: line
- cause: fixed-width boards in a nonwrapping row
- confidence: sure

## Changing the Justify row commits intermediate pane configurations
- where: src/react/stories/Strip.stories.tsx:247 (setJustifyRow)
- scenario: Switch the row from capped to full. The first write removes Inbox's cap, then a second write gives Inbox its fixed width while Docs and Music still retain their caps. Store event listeners can observe those committed mixed configurations before the remaining panes change. The row selector should commit the three panes' new configuration together.
- evidence: read
- severity: low
- size: function
- cause: a single row action runs separate transactions for each hint and placement write
- confidence: sure

## Tab arrow navigation starts from selection even when focus is on another tab
- where: src/react/stories/TabStack.stories.tsx:96 (tabKeys)
- scenario: In Tabs and Side, focus Editor with the keyboard, then click Preview in Safari, where clicking a button does not move keyboard focus. Preview becomes selected while Editor retains focus. Press Right in a horizontal tab list. The handler starts from Preview and moves to Console, although the key was pressed on Editor and should move to Preview.
- evidence: read
- severity: low
- size: function
- cause: keyboard navigation uses the selected ID instead of the focused event target
- confidence: likely

## The drop stories omit the pane header from its accessible tab panel
- where: src/react/stories/TabStack.stories.tsx:186 (StackOnDrop), src/react/stories/TabStack.stories.tsx:351 (ShowAndFallback)
- scenario: Stack Editor with Console, or open the Docs stack, then navigate to the selected tab's controlled panel with assistive technology. The tab points to the inner body only. The visible pane heading and drag grip sit outside the tabpanel, even though they change with the selected tab and are part of the displayed pane. The tabpanel should contain the pane's heading and body.
- evidence: read
- severity: low
- size: function
- cause: tab panel attributes are attached below the pane header
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 5 findings, files read: 4 -->
