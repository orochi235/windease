## Selecting a hidden tab erases its place in recent-tab history before it is shown
- where: src/store/container.ts:70 (shownTab)
- scenario: In a stack with fallback 'recent' and order A, D, B, C, show all four and select B, then C. Hide background tab B, call setActiveChild(B), and then select A while B is still hidden. The stack draws A throughout those last two selections, but recentTabs treats B as drawn and removes it from recentIds. Show B again, then close A and C. The stack falls back to D by order, although B was the most recently visited remaining tab.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: configured active ID bypasses the visibility check for every config write
- confidence: sure

## Recent-tab history reads the wrong page in a flowed stack
- where: src/store/container.ts:70 (shownTab)
- scenario: Attach a measured host using pageStrategy(stackStrategy) with mode 'flowed' and inner.fallback 'recent', with visible tabs A, B, and C in that order. Select B, then use the pager's next command to show C. The command changes page state and leaves the configured inner activeId at B. Now call setActiveChild(A). The history records B as the tab just left, even though C was the one drawn. stack.includes checks admission and wrapper filters but does not partition flowed pages.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: recent history uses arrangement membership without flowed page projection
- confidence: sure

## A deferred arrival can survive leaving its stack and activate on an unrelated return
- where: src/store/container.ts:214 (selectPendingArrival)
- scenario: Move a mounted pane into a show:'dropped' stack whose host includes only visible children. Move it out before showing it. Turn off show:'dropped', move it back while still mounted, then restore show:'dropped' and show the pane. The old arrival is still pending, its stack and selection tokens still match, and the pane steals the active tab. The return happened with automatic selection disabled and showing the pane is not a new arrival.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: function
- cause: deferred arrival is tied to pane and stack identity without tracking the membership change
- confidence: sure

## Recent history misses a zoom that opens an empty container through collapse policy
- where: src/store/container.ts:73 (shownTab)
- scenario: A stack with fallback 'recent' shows A. It also has B and a visible empty tray. A collapse policy reads the parent config and opens the tray when zoom names it. Set zoom to the tray. Layout now draws the tray, but the history comparison checks its collapse state using the old config, so A is never recorded. While zoomed, set activeId to B and then hide the tray. The stack shows B instead of returning to A, the last tab it showed before the tray.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: next-config zoom is evaluated against the current tree
- confidence: sure

## Recorded strategy-change events lose the outgoing node
- where: src/store/events.ts:315 (carryEventContext)
- scenario: Use the repository's recordEvents(store, 'container.strategyChanged') helper, swap a container's strategy, and read beforeStrategyChange on the recorded payload. The accessor returns undefined for that copy even though it returns the outgoing node for the original event. The helper copies the other context maps but omits strategyOrigins.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing strategy-origin map in event context copying
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 5 findings, files read: 6 -->
