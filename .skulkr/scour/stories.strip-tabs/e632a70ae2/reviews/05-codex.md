## The strategy map keeps using the preset size after the live tree resizes
- where: src/react/stories/StrategyMap.tsx:89 (StrategyMap)
- scenario: Narrow the Exotic Trees story window while Properties is open. The live Container observes its responsive frame, but the map still lays out the tree at the preset's designed viewport. Fixed-size bands and gaps consume different proportions of the live tree, so the map no longer depicts the layout on screen.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticTrees.stories.tsx, src/react/stories/presetCode.tsx
- size: function
- cause: designed viewport substituted for measured viewport
- confidence: sure

## The Home policy nominates a hidden pane after it has been hidden
- where: src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)
- scenario: Hide Home, then close Bravo on the custom board. The policy returns Home because the hidden node still has a focus capability. The store rejects the nomination and uses Charlie. The example policy should defer directly when its preferred successor cannot be shown.
- evidence: read
- severity: low
- size: line
- cause: capability check used as an eligibility check
- confidence: sure

## The Zoom story has no tab strip to show or use in stack mode
- where: src/react/stories/Strip.stories.tsx:477 (Zoom)
- scenario: Select stack with zoom set to none. The stack strategy reserves 28px and places only the first pane, but the story renders only the generic panel chrome. The band is blank, and the user cannot select another tab or see its tab strip disappear and return on zoom and unzoom.
- evidence: read
- severity: low
- size: function
- cause: the story reserves a tab band without rendering tabs
- confidence: sure

## Changing the fallback radio leaves the stack on its original policy
- where: src/react/stories/TabStack.stories.tsx:321 (ShowAndFallback)
- scenario: Open Show and fallback with the default next policy, switch the Ladle control to prev, then close LICENSE. The prose says the previous tab should show, but CHANGELOG appears instead of README. A new store is constructed for prev, but Provider captures the first store it receives and keeps using next.
- evidence: read
- severity: medium
- size: line
- cause: unkeyed Provider captures the first store
- confidence: sure

## Stacked title bars announce and handle the wrong arrow axis
- where: src/react/stories/TabStack.stories.tsx:419 (BandTabs)
- scenario: In the default stacked top layout, Preview is below Editor. The tablist announces horizontal and ArrowDown does not move selection, while ArrowRight does. With stacked left or right the reverse occurs because the title bars are placed next to one another along x. The band edge alone cannot determine the keyboard orientation.
- evidence: read
- severity: medium
- size: line
- cause: orientation follows the band edge instead of the tab arrangement
- confidence: sure

## Left and right stacked title bars cannot contain their own labels
- where: src/react/stories/TabStack.stories.tsx:437 (BandTabs)
- scenario: Select stacked and left or right. Each bar is 24px wide, but the story renders titles such as Preview as horizontal text with 10px padding on each side. The labels extend outside their bars and can be covered by the adjacent buttons, making tabs hard to identify. The title rendering should fit the narrow side bars.
- evidence: read
- severity: low
- fix: src/react/stories/tab-stack.css
- size: function
- cause: horizontal text styling reused for narrow side bars
- confidence: sure

## Inactive tabs point to nonexistent tab panels
- where: src/react/stories/TabStack.stories.tsx:120 (TabStrip), src/react/stories/TabStack.stories.tsx:434 (BandTabs)
- scenario: Open Tabs and side with Editor active. Preview and Console expose aria-controls pointing to ts-panel-preview and ts-panel-console, but Container mounts chrome only for the placed child and neither target exists. Switching tabs moves the broken relationships to the newly inactive buttons. Each tab should reference an existing associated panel, even when its content is inactive.
- evidence: read
- severity: low
- size: function
- cause: panel IDs exist only on mounted pane chrome
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 7 findings, files read: 4 -->
