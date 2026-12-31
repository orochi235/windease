## Deferred tab arrival can select a child on a later unrelated visit
- where: src/store/container.ts:213 (selectPendingArrival)
- scenario: With a host that admits only visible tabs, move mounted N into a stack configured with show: 'dropped', then move N out without showing it. Turn off show: 'dropped', move N back, turn the option back on, and show N. The first visit's pending entry survives both moves and the option changes, and it selects N even though the return move occurred with automatic selection disabled.
- evidence: read
- severity: low
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: deferred selection tracks the destination installation but lacks a membership visit identity
- confidence: sure

## Recent-tab history evaluates the new zoom against the old container config
- where: src/store/container.ts:72 (shownTab)
- scenario: Configure a stack with fallback: 'recent', active tab A, and a collapse policy that keeps an empty child open only while the parent config zooms it. Zoom empty child B, then set activeId to C while B covers it. The first write evaluates the collapse policy against the old config, so it misses the A-to-B transition. Hiding B leaves C displayed because A never entered the recent list. The fallback should return to A, the last tab shown before B.
- evidence: read
- severity: medium
- size: function
- cause: prospective selection reads collapse from the live pre-write view
- confidence: sure

## Naming an off-page tab erases its recent-tab history
- where: src/store/container.ts:68 (shownTab)
- scenario: Use an assigned pager around a recent-fallback stack with A on page 0 and D, B, C in that order on page 1. Select B and then A with setActiveChild, putting B in recentIds. Write inner.activeId = B with updateContainerConfig while still on page 0. The page still shows A, but the recent list drops B as though it were displayed. Now select C with setActiveChild and hide C. The stack shows D because it forgot B, the last tab actually shown on page 1.
- evidence: read
- severity: medium
- size: function
- cause: a named tab bypasses page and visibility admission in the history calculation
- confidence: sure

## Recorded strategy-change events lose their previous strategy record
- where: src/store/events.ts:315 (carryEventContext)
- scenario: Use recordEvents to capture container.strategyChanged while calling setStrategy, then pass the recorded payload to beforeStrategyChange. The result is undefined even though running the same lookup on the emitted payload returns the previous node. The recorder copies per-event context for this exact use, but the copy omits the strategy context map.
- evidence: read
- severity: low
- size: line
- cause: strategyOrigins missing from copied context maps
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 4 findings, files read: 6 -->
