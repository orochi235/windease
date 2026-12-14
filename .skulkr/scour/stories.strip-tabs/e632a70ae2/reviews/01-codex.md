## The strategy map crops panes that the live preset can scroll to
- where: src/react/stories/StrategyMap.tsx:126 (StrategyMap)
- scenario: Open Exotic / Strip's Firefox 100-tabs preset and open Properties. The live strip scrolls to tab-97, but the SVG viewBox ends at the 1280px viewport and clips the offscreen tab boxes. The miniature takes neither the full scrollable extent nor the current scroll offset into account, so it cannot show those tabs even after the live strip scrolls to them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed viewport bounds and no scroll input
- confidence: sure

## The map paints pane outlines in insertion order instead of window stacking order
- where: src/react/stories/StrategyMap.tsx:132 (StrategyMap)
- scenario: Open the GIMP 2.8 multi-window preset. The Layers utility window overlaps photo.jpg and has higher rect.z in the live desktop. The SVG paints Layers first because the desktop strategy preserves input order in its placement map, so photo.jpg covers part of Layers in the miniature.
- evidence: read
- severity: low
- fix:
- size: function
- cause: SVG draw order ignores layout depth
- confidence: sure

## The close-Home demonstration relies on the browser focusing a clicked button
- where: src/react/stories/SuccessorPolicy.stories.tsx:159 (SendingFocusHome)
- scenario: On a fresh custom board, click Home's close button in Safari, where clicking a button leaves focus unchanged. Bravo still holds store focus, so unregistering Home never calls the successor policy. The story says the policy will return undefined and the built-in successor will decide. The exercise needs Home to hold focus before it is closed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: implicit pointer focus prerequisite
- confidence: likely

## The Shares story promises proportions even when pane floors change them
- where: src/react/stories/Strip.stories.tsx:188 (Shares)
- scenario: At 720px, select neighbor mode and drag the first seam left until Nav is 40px. Its stored share is about 5.7% of 696px. Set the width to 240px and that fraction would yield about 12px, but Nav stays at its 40px floor and the other panes divide the remaining space. The story should describe the width behavior subject to pane minimums.
- evidence: read
- severity: low
- fix:
- size: line
- cause: proportion claim omits pane floors
- confidence: sure

## The Steps readout counts the remainder as a fractional cell
- where: src/react/stories/Strip.stories.tsx:350 (stepChrome)
- scenario: Focus the seam between Editor and Logs and press Right once. Editor goes from 240px to 252px and Logs from 245px to 233px. The neighbor resize stores both widths, and the readout prints 19.416666666666668 cols for Logs. The story describes whole cells plus the five spare pixels, which the readout should show separately.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stored pixels divided directly by cell width
- confidence: sure

## Hidden tabs can be selected and acted on while another pane is showing
- where: src/react/stories/TabStack.stories.tsx:74 (TabStrip)
- scenario: In Show and Fallback with fallback set to next, hide the initial LICENSE tab. CHANGELOG shows, but LICENSE remains in the tab strip because useStack includes hidden children. Click LICENSE or press Left from CHANGELOG and useStack selects LICENSE while the layout still shows README. The Showing readout and Close/Hide buttons then target the hidden LICENSE instead of the pane on screen. The strip, readout, and actions need the same visible-child selection as the body.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: tab model includes lifecycle-hidden children
- confidence: sure

## Adding tabs can create controls clipped outside the stack
- where: src/react/stories/TabStack.stories.tsx:411 (BandTabs)
- scenario: Leave Tabs and Side on its default stacked/top settings and click Add a pane nine times. The twelfth 24px bar starts at y=264px in a stack at most 244px tall, so the stack's overflow:hidden clips it completely. Add a pane keeps creating focusable controls that cannot be seen or clicked. The story needs to keep the added tabs reachable when the reserved band runs out of room.
- evidence: read
- severity: medium
- fix: src/react/stories/tab-stack.css
- size: design
- cause: unbounded tab count in a fixed clipped band
- confidence: sure

## Tabs and Side has no arrow-key navigation in either tab layout
- where: src/react/stories/TabStack.stories.tsx:395 (BandTabs)
- scenario: In Tabs and Side, focus Editor and press Right with the tabs on top, or Down with the tabs on the left. The active tab remains Editor because the tablist has no keyboard handler. Every tab is also a separate Tab stop, unlike TabStrip in the same story file, where arrow keys switch tabs within a single Tab stop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab band omits tablist keyboard behavior
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 8 findings, files read: 4 -->
