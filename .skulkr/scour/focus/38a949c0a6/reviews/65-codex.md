## Headless navigation recomputes a drag-open layout as if the drag ended
- where: src/focus/strategy-visibility.ts:269 (shownChildren)
- scenario: A headless host passes a drag to runStrategyForContainer and uses its placements as the geometry source, without implementing the optional activeDrag callback. An empty strip child opened by the collapse policy during that drag can have a full-size rect, yet the authoritative navigation projection rejects it because it reruns the layout with the resting collapse extent. The navigation target should remain available while the host is drawing it open. Succession should still use the resting layout.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/focus/navigable.ts, src/focus/resolve.ts
- size: function
- cause: headless drag input has no navigation fallback
- confidence: sure

## Navigation keeps stale rectangles for zero-width panes in an unhosted strip
- where: src/focus/strategy-visibility.ts:168 (hasCurrentFocusLayout)
- scenario: A geometry-only host has measured two ordinary panes in a built-in strip. The app patches the second pane's fixed width to zero and resolves Next before the geometry refreshes. The strip's viewport-free visibility query already excludes the pane, but its answer is ignored because the strip has neither zoom nor maxItems. The stale positive rectangle still lets Next focus the zero-width pane.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/layout/strip/strategy.ts
- size: function
- cause: authoritative visibility ignores viewport-independent size exclusions
- confidence: sure

## A geometry error drops the remaining reorder announcements in a transaction
- where: src/focus/announcer.ts:269 (bindAnnouncer)
- scenario: Focus is inside a nested group. One transaction reorders the group among its siblings and then the focused pane within the group. The geometry source throws while measuring a sibling of the group, the same failure mode the deferred-move tests exercise. The transaction-end listener has cleared the queue and exits on the throw, so it also drops the later reorder inside the group, where all measurements are usable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one listener guard covers all queued reorders
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 3 findings, files read: 10 -->
