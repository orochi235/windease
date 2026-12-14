## The layout map clips most panes in the Firefox 100-tab preset
- where: src/react/stories/StrategyMap.tsx:126 (StrategyMap)
- scenario: Open the Properties tab for Exotic / Strip's Firefox 100-tab preset. Its 97 ordinary tabs have 76px floors and are all placed across a scrollable row, but the SVG viewBox stops at the 1280px viewport, so most of the placed tabs disappear from the miniature even after they are scrolled into view.
- evidence: read
- severity: low
- fix: src/react/stories/StrategyMap.tsx
- size: function
- cause: SVG bounds use the viewport while the map draws unscrolled content coordinates
- confidence: sure

## The focus-successor boards place the focus indicator on the wrong element
- where: src/react/stories/SuccessorPolicy.stories.tsx:79 (Pane)
- scenario: Close Bravo and watch focus move to Charlie or Home. FocusProvider focuses the outer Container-generated data-node wrapper, while the story's .pol-pane:focus outline applies only to the inner div. The story's pane highlight never follows the focus shown by its readout.
- evidence: read
- severity: low
- fix: src/react/stories/policies.css
- size: line
- cause: focus selector targets inner chrome
- confidence: sure

## The Shares demo promises proportions at widths where its minimum pane size takes over
- where: src/react/stories/Strip.stories.tsx:187 (Shares)
- scenario: At 720px drag the first seam left until Nav hits its 40px minimum, then move the width slider to 240px. The stored share is about 40/696, which would give Nav about 12px in the narrower row. The 40px minimum still applies, so the pane takes about 19% of the usable width despite the story saying every pane keeps its proportion.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: line
- cause: demo copy omits the configured minimum widths
- confidence: sure

## The Steps demo reports fractional terminal columns after resizing the last pair
- where: src/react/stories/Strip.stories.tsx:350 (stepChrome)
- scenario: Focus the Editor–Logs seam and press Right once. Editor grows from 240px to 252px and Logs shrinks from 245px to 233px, retaining the five extra pixels. The Logs readout divides 233 by 12 and calls the result 19.416666666666668 columns. There are 19 whole cells and 5 remainder pixels.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: function
- cause: pixel remainder is counted as part of a terminal cell
- confidence: sure

## Hidden tabs stay selectable and can make the Hide action throw
- where: src/react/stories/TabStack.stories.tsx:94 (TabStrip)
- scenario: In ShowAndFallback with the default next policy, hide LICENSE, then click its still-enabled tab. The tab gets aria-selected and the readout says LICENSE while the layout falls back to the first visible pane, README. Hide LICENSE is now offered again and throws illegal-transition when clicked. Hidden tabs should be skipped by tab selection and by active-only actions.
- evidence: read
- severity: medium
- fix: src/react/stories/TabStack.stories.tsx, src/react/dnd/useStack.ts
- size: function
- cause: the tab model includes hidden children while stack layout excludes them
- confidence: sure

## Added stacked tabs become unreachable outside the clipped band
- where: src/react/stories/TabStack.stories.tsx:411 (BandTabs)
- scenario: In the default top stacked example, click Add a pane nine times. The twelfth 24px bar starts at y=264, outside a frame with at most 260px of height. The fixed, clipped stack hides the button completely, so a pointer user cannot select the newly added pane. The add control continues accepting clicks beyond the visible capacity.
- evidence: read
- severity: medium
- fix: src/react/stories/TabStack.stories.tsx, src/react/stories/tab-stack.css
- size: function
- cause: unbounded pane additions in a fixed clipped frame
- confidence: sure

## The sided tablist lacks arrow navigation and makes each tab a Tab stop
- where: src/react/stories/TabStack.stories.tsx:394 (BandTabs)
- scenario: Choose a left strip in TabsAndSide, focus its selected Editor tab, and press Down. Focus and selection stay on Editor because the tablist has no key handler. Tab then enters each unselected tab in turn because every button is in the page tab order. A vertical tablist should expose its orientation and let arrow keys move between its tabs.
- evidence: read
- severity: low
- fix: src/react/stories/TabStack.stories.tsx
- size: function
- cause: BandTabs omits tablist orientation, roving focus, and keyboard handling
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 7 findings, files read: 4 -->
