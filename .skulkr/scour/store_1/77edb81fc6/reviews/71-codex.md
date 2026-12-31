## Re-enabling recent-tab fallback resurrects history from the previous session
- where: src/store/container.ts:151 (writeContainerConfig)
- scenario: In a stack with tabs A, B, C and `fallback: 'recent'`, select B and then C. Change fallback to `'next'`, then back to `'recent'` while C is still showing, and close C. The stack selects B from the old history even though C was the only tab shown since enabling recent fallback. The README says the history starts when the stack gets the setting, so the stack should show its first remaining tab, A.
- evidence: read
- severity: medium
- size: function
- cause: recent tab history is retained when the policy is disabled
- confidence: sure

## Updating stack config treats a hidden active ID as the tab on screen
- where: src/store/container.ts:70 (shownTab)
- scenario: In a recent-fallback stack ordered A, D, B, C, start on A, select B, return to A, and hide B. Set `activeId: B` via `updateContainerConfig` while B is hidden. The strategy keeps showing A, but the store records A as left and removes B from recent history. Select C, show B, then close C and A. The stack shows D even though B is the most recently shown remaining tab.
- evidence: read
- severity: medium
- size: function
- cause: a named selection bypasses visibility and wrapper admission in recent history
- confidence: sure

## A desktop view can veto raising a window shown in another view
- where: src/store/focus/focus.ts:108 (rankingFor)
- scenario: Attach two measured ContainerHosts to one desktop with `raise: 'focus'`. The first shows overlapping windows A and B, with B on top. The second attaches last and filters A out using `includeChild`. Focus A from the first view. Focus changes, but the raise resolves the second host and rejects A at its filter, leaving B over A in the view where A was focused.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: design
- cause: desktop stacking resolves only the default host
- confidence: sure

## A deferred arrival can survive a round trip out of its stack
- where: src/store/container.ts:210 (selectPendingArrival)
- scenario: Move a mounted pane into a `show: 'dropped'` stack whose host includes only visible children. Before showing it, move it out, temporarily turn off `show: 'dropped'`, move it back, and turn the setting back on. Showing the pane now activates it from the first arrival even though the current arrival happened with the option off. The pending entry checks the stack installation and selection and sees the same parent again, so it treats two separate stays as one.
- evidence: read
- severity: low
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: function
- cause: deferred arrival tracks the destination but lacks a membership epoch
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts

<!-- done: 4 findings, files read: 6 -->
