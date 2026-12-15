## Hiding a pane can bypass the focus successor policy
- where: src/react/stories/SuccessorPolicy.stories.tsx:88 (Pane)
- scenario: In Safari on macOS, where a mouse click on a button does not give it DOM focus, start with Bravo focused and click Alpha's hide button. The handler hides Alpha while Bravo stays focused, so no successor is chosen. On a browser that focuses clicked buttons, FocusProvider first focuses Alpha and hiding it chooses Bravo as its successor. The hide gesture should consistently exercise focus succession for the pane it removes, as the destroy gesture does. Click Home's hide button to see the same difference with an observable result: Safari leaves Bravo focused, while the focus-on-click path moves to Alpha.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hide relies on native button focus
- confidence: likely

## Strategy Map keeps using the preset viewport after the live tree resizes
- where: src/react/stories/StrategyMap.tsx:91 (StrategyMap)
- scenario: Open Exotic / Trees → Golden Layout and narrow the browser. The live Container measures its frame, but the map runs the tree at the fixed 1600 × 900 preset viewport. Pixel-sized tab headers and minimum pane sizes therefore take different proportions in the map, and dragging a seam in the resized tree can produce a different arrangement there. A miniature of the live layout should use the live viewport.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticTrees.stories.tsx, src/react/stories/presetCode.tsx
- size: function
- cause: preset dimensions used for responsive layout
- confidence: sure

## Stacked tab keyboard navigation runs across the wrong axis
- where: src/react/stories/TabStack.stories.tsx:419 (BandTabs)
- scenario: Open Tabs And Side with its default stacked top band and focus Editor. Preview is directly below it, but Down does nothing and Right selects it. For stacked left or right bands the bars sit side by side and the error reverses. The keyboard direction and aria-orientation should describe the rendered sequence in both modes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: orientation ignores stacked geometry
- confidence: sure

## Inactive tabs reference tab panels that do not exist
- where: src/react/stories/TabStack.stories.tsx:120 (TabStrip), src/react/stories/TabStack.stories.tsx:434 (BandTabs)
- scenario: Open Tabs And Side with Editor selected. Preview advertises aria-controls="ts-panel-preview", but the stack withholds the Preview pane and Container unmounts its chrome, so that ID cannot resolve. The same happens in both stories using TabStrip. Tabs should have an existing associated panel, with inactive panels hidden.
- evidence: read
- severity: low
- fix:
- size: design
- cause: tab semantics tied to placed chrome
- confidence: sure

## The stack-on-drop instructions point to a tab that cannot be dragged
- where: src/react/stories/TabStack.stories.tsx:193 (StackOnDrop)
- scenario: Drop Editor onto Preview to create a stack, then drag the Editor tab button out as directed. The tab button only activates the pane, so nothing moves. Dragging the active pane's header out works and dissolves the two-tab stack when one pane remains.
- evidence: read
- severity: low
- fix:
- size: line
- cause: instructions identify the wrong drag source
- confidence: sure

## Left and right stacked bars cannot display their tab titles
- where: src/react/stories/TabStack.stories.tsx:359 (TAB_SIZE), src/react/stories/TabStack.stories.tsx:439 (BandTabs)
- scenario: Select stacked tabs on the left or right. Each button is a 24px-wide column, but it uses the same horizontal title and 20px total horizontal padding as a full-width bar. Titles such as Preview overflow into the adjacent bar or become obscured by it. The side bars should keep their labels legible within their own bounds.
- evidence: read
- severity: medium
- fix: src/react/stories/tab-stack.css
- size: function
- cause: horizontal button styling on narrow vertical bars
- confidence: sure

## Files read
src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 6 findings, files read: 4 -->
