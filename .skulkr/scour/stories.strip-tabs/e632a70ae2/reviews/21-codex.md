## Fill Pane retains every resize report for the lifetime of the story
- where: src/react/stories/Strip.stories.tsx:265 (FillPane)
- scenario: Repeatedly drag the files pane seam or resize it with the keyboard. Every completed resize retains another string and copies the entire report history, even though the readout only uses the count and latest report. Memory and per-report work grow for as long as the story runs.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: function
- cause: unbounded history for a count and latest value
- confidence: sure

## Seam Reach's scroll mode expands the page instead of providing a scrollable row
- where: src/react/stories/Strip.stories.tsx:1074 (SeamReachRow)
- scenario: Select the crowded preset, then set overflowMode to scroll. The pane requests exceed the 510px viewport, so Container grows to the overflow extent. There is no fixed-width scrolling wrapper or scrollRef, so the extra panes and seams spill out into the page instead of scrolling within the example's viewport.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: function
- cause: missing scroll viewport binding
- confidence: sure

## The strategy map can miss a layout change before its subscription attaches
- where: src/react/stories/StrategyMap.tsx:150 (StrategyMap)
- scenario: Mount the map for a visible strip alongside a sibling that hides a pane in its mount layout effect. The map computes boxes during render, before the change. The store publishes the hide before the map attaches its passive subscription, which never checks what changed since render. With the same map props, the hidden pane remains in the map until the next store notification.
- evidence: read
- severity: low
- fix: src/react/stories/StrategyMap.tsx
- size: function
- cause: render snapshot and subscription are disconnected
- confidence: likely

## Switching a large stack to side title bars leaves less than the reserved body width
- where: src/react/stories/TabStack.stories.tsx:562 (TabsAndSide)
- scenario: In strip mode, add 19 panes to the three initial panes, then switch to stacked tabs on the left. The story expands the root to 664px for 528px of tabs, a 120px body and 16px of outer padding. The stack chrome consumes two more horizontal border pixels before the inner Container measures its viewport, leaving a 118px body.
- evidence: read
- severity: low
- fix: src/react/stories/TabStack.stories.tsx, src/react/stories/tab-stack.css
- size: function
- cause: viewport allowance omits the stack border
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 4 findings, files read: 4 -->
