## A reorder can announce a focused subtree that is outside the host's focus scope
- where: src/focus/announcer.ts:330 (announceReorder)
- scenario: Focus Editor inside Group, give Group two visible siblings, and have the geometry source exclude Editor from its focus scope while still including Group. Reorder Group among its siblings. The reorder speaks Group's new position because its peer checks only test Group. Moving Group to another parent under the same scope is silent because the move path checks Editor, the actual focused pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reorder omits the focused pane's scope check
- confidence: sure

## A throwing focus-scope query aborts the deferred move announcements
- where: src/focus/announcer.ts:250 (bindAnnouncer)
- scenario: Bind a custom GeometrySource whose scope query throws when its host has been detached before the queued move announcement runs. Moving a focused pane then lets the exception escape the microtask and skips the cleanup that clears the draining batch. The scope query should receive the same per-announcement error handling as the geometry reads used to compose the message.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scope callback runs outside the announcement guard
- confidence: sure

## Hiding and closing the focused pane in one transaction announces only the hide
- where: src/focus/announcer.ts:213 (bindAnnouncer)
- scenario: Focus Editor, then in one transaction hide it, show it, focus it again, and unregister it. The transaction queues a hidden departure and a destroyed departure for the same lifecycle. At delivery Editor is gone, so the hidden event passes the live-record check and claims the deduplication entry. The close event is then discarded, and the live region reports “Editor hidden” for a pane that was closed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first departure wins deduplication regardless of the committed outcome
- confidence: sure

## Selecting a tab can calculate flowed pages with the pointer in the wrong frame
- where: src/focus/arrangement.ts:447 (pageStateFor)
- scenario: Use a desktop with iconFrom set to top-right around a flowed pager and a custom stack that uses the layout pointer to decide whether a second tab fits. At x=20 in a 300px host, normal layout gives the pager pointer x=280, but setActiveChild calculates pages using x=20. When the two positions yield different page boundaries, selecting a tab writes the page from the unmirrored calculation and the tab stays offscreen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: page selection traversal omits desktop's pointer transform
- confidence: sure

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
