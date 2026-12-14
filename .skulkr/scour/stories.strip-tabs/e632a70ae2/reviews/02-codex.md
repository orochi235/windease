## The Shares story promises proportions even when the pane floors prevent them
- where: src/react/stories/Strip.stories.tsx:187 (Shares)
- scenario: Drag a seam until a pane is near its 40px minimum at 720px, then move the slider down to 240px → that pane hits its 40px floor instead of keeping its previous fraction of the row, contrary to the story's instructions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: proportional sizing claim omits the configured minimum width
- confidence: sure

## Resizing the logs pane reports the leftover five pixels as a fractional column
- where: src/react/stories/Strip.stories.tsx:352 (stepChrome)
- scenario: In Steps, move the seam between editor and logs one cell to the right → logs is stored at 233px and its readout says 19.416666666666668 cols, even though the story describes whole 12px cells plus a separate 5px remainder.
- evidence: read
- severity: low
- fix:
- size: line
- cause: converts all stored pixels into columns including the remainder
- confidence: sure

## Adding stacked tabs can make the newest tab unreachable
- where: src/react/stories/TabStack.stories.tsx:437 (TabsAndSide)
- scenario: In the default top stacked mode, click Add a pane eight times to reach eleven panes → the eleventh 24px bar starts at y=240 in a stack with at most 244px of content height, and further bars sit entirely outside the clipped stack. The body has no height and the new tabs cannot be operated as the story promises.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: add action ignores the available room for stacked bars and body
- confidence: sure

## Adding enough strip tabs clips the newest tabs
- where: src/react/stories/TabStack.stories.tsx:418 (BandTabs)
- scenario: Select strip and left, then add panes repeatedly → the vertical flex tab list has a fixed height with no overflow handling, and the stacked panel clips the tabs that extend past its bottom. For a top strip the same issue occurs horizontally when the labels and gaps exceed the available width.
- evidence: read
- severity: medium
- fix: src/react/stories/tab-stack.css
- size: line
- cause: fixed tab band has no scrolling or wrapping behavior
- confidence: sure

## Moving to another tab omits a usable tab-to-panel keyboard relationship
- where: src/react/stories/TabStack.stories.tsx:98 (TabStrip), src/react/stories/TabStack.stories.tsx:399 (BandTabs)
- scenario: Navigate either story with a screen reader → the buttons announce as tabs, but the selected tab has no associated tabpanel to identify or navigate to, since the pane body is ordinary div markup with no matching role or ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab markup lacks the corresponding panel semantics
- confidence: sure

## The sided tab lists do not support keyboard navigation between tabs
- where: src/react/stories/TabStack.stories.tsx:391 (BandTabs)
- scenario: Select the left strip and focus Editor with Tab, then press Down Arrow → the focus and selection stay on Editor. Tab instead stops on every tab, including unselected ones. The left and right lists also advertise the implicit horizontal tablist orientation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tablist omits orientation and roving keyboard handling
- confidence: sure

## Hidden tabs remain selectable and the readout can claim a hidden pane is showing
- where: src/react/stories/TabStack.stories.tsx:75 (TabStrip), src/react/stories/TabStack.stories.tsx:231 (ActiveReadout)
- scenario: In Show and fallback, hide LICENSE and then select its still-present tab → it gets aria-selected and the readout says Showing: license, but the strategy excludes the hidden pane and draws README instead. With the first fallback, hiding README can produce the same disagreement immediately without clicking a tab.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: the tab model uses raw child order while layout uses visible children
- confidence: sure

## The strategy map cuts off scrollable panes outside the initial viewport
- where: src/react/stories/StrategyMap.tsx:126 (StrategyMap)
- scenario: Open Properties for the Figma canvas preset → the live canvas can pan to Cover at negative coordinates and Archive at x=18000, but the map's fixed 0 0 1440 900 SVG viewBox clips both frames despite their placement being in the map data.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: map bounds use the initial viewport and omit the extents of the placements
- confidence: sure

## The custom successor policy nominates Home even when Home is hidden
- where: src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)
- scenario: On the custom board, hide Home with its minus button, then close Bravo → the policy returns the hidden Home ID and the store rejects the result as unusable before choosing Charlie. The example policy should defer explicitly when its target cannot take focus, as it does when Home was destroyed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: checks record existence without checking visibility
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 9 findings, files read: 4 -->
