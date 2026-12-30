## A return move loses the departure layout when a peer's hints change
- where: src/focus/announcer.ts:233 (bindAnnouncer)
- scenario: In a hosted horizontal strip, give Editor and Logs fixed widths of 100 and focus Editor. Move Editor to another root, set Logs' hints.maxSize.w to 0, and return Editor to the original slot in the same transaction. Both projections use Logs' final hints, so the announcer compares position 1 of 1 with itself and stays silent. The departure position was 1 of 2, so the return should announce position 1 of 1, as it does when the same shrink is made through a placement size patch.
- evidence: read
- severity: medium
- fix: src/focus/announced-order.ts, src/focus/revealed.ts
- size: design
- cause: arrangement history restores placement and container settings but leaves peer hints at their final values
- confidence: sure

## Selecting a flowed tab can paginate in the wrong pointer coordinates
- where: src/focus/arrangement.ts:439 (pageStateFor)
- scenario: Wrap a pointer-sensitive stack strategy in a flowed pager with a 30 px top bar. Let the stack fit two tabs while its local pointer y is below 30 and one otherwise. With the host pointer at y=40, drawing passes y=10 and puts the second tab on page 0. setActiveChild passes y=40 to the pagination trial, puts the second tab on page 1, and writes a page selection based on a layout the user never saw. The selection should use the same pointer frame as the pager's layout.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: page selection shrinks the viewport but passes the root pointer unchanged
- confidence: sure

## A navigation hook can receive resize locks from a different host's arrangement
- where: src/focus/resolve.ts:207 (builtinResolve)
- scenario: Mount two hosts for the same container. Its source host uses a strip with a navigate hook that skips resize-locked panes, and the default host uses a grid. Give a recursive strip pane a resize-locked visible descendant on the same axis. The strip layout forwards that lock to the pane, but the navigation row resolves its inherited locks with the default grid, so the hook can select the pane it would skip with its own layout inputs.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: the selected host's strategy is left out of the layoutRow context
- confidence: sure

## One stale rect can reverse cycling between fully measured roots
- where: src/focus/resolve.ts:155 (cycleOrder)
- scenario: Register roots A, B, C in that order, with a focusable pane in each, and draw the roots in screen order A, C, B. If only A's pane has a stale rect after a layout edit, cycleOrder falls back to root registration order for the whole ring. Cycling forward from C wraps to A, even though B is still measured and follows C on screen. The ordering between the current measurements should still be respected.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: one stale measurement switches the whole tree to a traversal that only sorts siblings inside roots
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
