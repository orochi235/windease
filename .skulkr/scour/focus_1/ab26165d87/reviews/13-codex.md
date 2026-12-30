## Reverse focus cycling gets stuck when geometry is stale and focus raises panes
- where: src/focus/resolve.ts:121 (cycleOrder)
- scenario: Open three measured panes A, B, C in a placed container with `raise: 'focus'`. While the geometry source reports its measurements are stale, cycle backwards from C. B is selected and raised, making the fallback order A, C, B. Cycling backwards again selects C and raises it, restoring A, B, C. Further reverse cycles alternate between B and C and never reach A while the measurements remain stale.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: fallback order follows focus-induced stacking changes
- confidence: sure

## A desktop inside another desktop loses its own raise configuration
- where: src/focus/arrangement.ts:129 (raiseModeFor)
- scenario: Use `desktopStrategy(desktopStrategy())` with outer `minimize: 'icon'` and `inner: { raise: 'focus' }`. Minimize two windows with preferred sizes and the same saved position so the inner desktop draws their overlapping icons. Focusing the lower icon leaves its rank unchanged. The inner desktop draws and ranks those icons, but raiseModeFor only reads the first desktop's options, so the raise configured on the layer that owns them never runs.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: raise lookup stops at the outer desktop
- confidence: sure

## An unknown peer makes geometry-free announcements count known unplaced panes
- where: src/focus/announced-order.ts:29 (visibleOrder)
- scenario: A headless app hosts the same container twice under one strategy ID. One unmeasured host uses a strip with `maxItems: 1` and admits Editor and Logs. The other admits only Preview and uses a custom strategy without a visibility query or viewport. When the focused Editor arrives first in the strip, the layout answers open for Editor, unplaced for Logs, and unknown for Preview. With no geometry source, the announcement says position 1 of 3. Even if Preview is counted on the unknown answer, Logs is known to be unplaced and the total should be 2.
- evidence: read
- severity: low
- fix: src/focus/announced-order.ts
- size: function
- cause: one unknown answer discards the other per-pane visibility answers
- confidence: sure

## A reorder counts a newly admitted pane even when its undated rectangle is zero-width
- where: src/focus/announced-order.ts:123 (reorderedPeers)
- scenario: A headless strip with `maxItems: 2` starts in the order Editor, Logs, Preview. Its host supplies undated geometry, including a zero-width box for Preview after moving Preview to the front, and the store has no measured layout viewport. The order projection knows Preview is now among the first two, but has no extent from the host. The announcement says Editor moved to position 2 of 2. The supplied box makes Preview unreachable, so the new reachable order is Editor alone, at position 1 of 1.
- evidence: read
- severity: low
- fix: src/focus/announced-order.ts
- size: function
- cause: newly admitted peer checks collapse but ignores explicit undersized geometry
- confidence: likely

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 4 findings, files read: 8 -->
