## Fill Pane retains and copies every resize report for the life of the story
- where: src/react/stories/Strip.stories.tsx:265 (FillPane)
- scenario: Repeatedly resize a seam with the arrow keys → each completed resize appends a string and copies the entire report array. The UI only displays the count and latest report, so neither memory nor the cost of an update needs to grow with the number of resizes.
- evidence: read
- severity: low
- size: function
- cause: unbounded report history for a count and last value
- confidence: sure

## The strategy map can miss a store publication during mount
- where: src/react/stories/StrategyMap.tsx:150 (StrategyMap)
- scenario: Mount a Properties map alongside a component whose layout effect hides a pane and calls `store.flushNow()` → the map has already memoized the pre-hide boxes, but its passive effect has yet to subscribe. The stale pane can stay in the map until an unrelated store publication or prop change.
- evidence: read
- severity: low
- size: function
- cause: passive subscription with no post-subscribe snapshot check
- confidence: sure

## Tab and panel IDs collide when two tab-stack examples share a page
- where: src/react/stories/TabStack.stories.tsx:89 (panelAttrs), src/react/stories/TabStack.stories.tsx:163 (TabStrip), src/react/stories/TabStack.stories.tsx:512 (BandTabs)
- scenario: Render two `TabsAndSide` instances side by side to compare top and left tabs → both start with Editor selected and emit `ts-tab-editor` and `ts-panel-editor`. The second example's accessible-name and controls references can resolve to elements in the first example. Each tab and panel needs the ID of its counterpart in the same instance.
- evidence: read
- severity: low
- size: design
- cause: document IDs derived from store-local node IDs alone
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 3 findings, files read: 4 -->
