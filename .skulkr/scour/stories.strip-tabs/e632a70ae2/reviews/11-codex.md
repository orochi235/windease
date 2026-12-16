## The Properties map initializes strategies with an empty child list
- where: src/react/stories/StrategyMap.tsx:63 (mapTree)
- scenario: A strategy without persisted state derives its initial state from its visible children. For example, the strategy in src/container-host.test.ts initializes to items.length and gets 2 from the live host with two panes. The map would seed that strategy with 0 even though it then lays out both items. A layout driven by that state can disagree with its live preview on first render.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initializer called before projecting the strategy inputs
- confidence: sure

## Hiding Home leaves the focus policy returning a hidden successor
- where: src/react/stories/SuccessorPolicy.stories.tsx:64 (homeOnDestroy)
- scenario: Hide Home on the Custom board, then close Bravo. canFocus still returns true for hidden Home because it checks the focus capability. The policy returns Home and the store traces an unusable policy answer before falling back to Charlie. The example policy should defer itself when its home target cannot receive focus.
- evidence: read
- severity: low
- fix:
- size: line
- cause: focus capability used as a visibility check
- confidence: sure

## The Firefox Properties map draws the pinned-strip label across other tabs
- where: src/react/stories/StrategyMap.tsx:127 (StrategyMap)
- scenario: Open Properties for Firefox 100 tabs. Ninety-seven tabs of at least 76px make the 560px overview scale roughly 0.074 or less. The 120px pinned strip then occupies under 9px of screen width, but the map forces its "strip · axis x" label to at least 9px font size and centers it on that strip. The text spans several neighboring tabs, making it look like their label too. Its width estimate already detects that it cannot fit, but the font floor overrides that result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: minimum font size overrides the label fit calculation
- confidence: sure

## The focus successor demo gives its action buttons glyph-only names
- where: src/react/stories/SuccessorPolicy.stories.tsx:88 (Pane)
- scenario: Navigate to the action buttons on Bravo or list the buttons with a screen reader. The names come from the visible dash and cross, while the title attributes provide secondary descriptions. The buttons should have names identifying the action and pane, such as "Hide Bravo" and "Close Bravo".
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon-only buttons lack explicit accessible names
- confidence: sure

## The Steps story omits the cell counts for the initial layout
- where: src/react/stories/Strip.stories.tsx:354 (stepChrome)
- scenario: Open Strip > Steps. The rendered widths are 240px, 240px, and 245px, as asserted by e2e/strip-step.spec.ts. All three readouts say "fill" because no placement sizes have been written. The story's cell readout should report 20 cols, 20 cols, and 20 cols + 5px immediately, including the remainder it demonstrates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readout uses placement requests instead of rendered widths
- confidence: sure

## Sideways stacked tabs can leave the demo pane too narrow to read
- where: src/react/stories/TabStack.stories.tsx:479 (TabsAndSide)
- scenario: Choose stacked tabs on the left or right and click Add a pane until disabled. Twenty-six 24px bars consume 624px of a stack at most 644px wide, leaving at most 20px for the body. The panel body's 12px padding on each side alone exceeds that, and the title and body text are clipped. The top and bottom choices reserve space for pane content, and the left and right choices need a width reserve as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capacity reserves a body minimum only on the vertical axis
- confidence: sure

## The tab stack demos leave their tablists unnamed
- where: src/react/stories/TabStack.stories.tsx:111 (TabStrip), src/react/stories/TabStack.stories.tsx:450 (BandTabs), src/react/stories/TabStack.stories.tsx:457 (BandTabs)
- scenario: Use a screen reader to navigate by tablist after making stacks in Stack on Drop or choosing a tab band in Tabs and Side. The individual tabs have names, but their tablist has no name identifying the group. The story should give each tablist an accessible name, including when bars are drawn separately.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tablist labels omitted from consumer markup
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 7 findings, files read: 4 -->
