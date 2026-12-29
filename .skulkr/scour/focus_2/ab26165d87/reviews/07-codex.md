## Destroying the last nested host leaves stale size limits in its parent
- where: src/focus/strategy-visibility.ts:165 (registerFocusStrategies)
- scenario: In the nested-limits setup in src/container-host.test.ts, keep the outer host and nested node alive. Give their children 30px and 80px minimum widths, and mount a nested host whose filter admits only the 30px child. Read the outer layout, destroy only the nested host, and read the outer layout again. The final detach skips the ancestor notification, so the cached 30px allocation survives while a fresh layout admits both children and allocates 80px. This also occurs with no collapse policy.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: last detach suppresses all ancestor invalidation
- confidence: sure

## Move announcements undercount siblings revealed by hiding other panes
- where: src/focus/revealed.ts:73 (rearrangedIntoView)
- scenario: Draw a strip with maxItems 2 and visible children A, B, C, so the geometry says C is unplaced. In a single transaction hide A and B and move the focused pane X into the end of that strip. Let the move announcement run against the last drawn geometry, with no explicit isCurrent answer. The current layout admits C and X. The wrapper discounts stale geometry for arriving X but still believes the old unplaced answer for C, because the previous arrangement uses today's lifecycle and has no record of the hides. The announcement says X is in position 1 of 1 instead of 2 of 2.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: design
- cause: previous visibility omits lifecycle changes
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 2 findings, files read: 4 -->
