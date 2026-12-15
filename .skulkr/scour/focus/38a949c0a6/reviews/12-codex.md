## Moving a sibling past the focused pane leaves the pane's new ordinal unannounced
- where: src/focus/announcer.ts:91 (bindAnnouncer)
- scenario: In a visible strip ordered A, B, C, focus B and call reorderInParent(A, 2). B becomes first instead of second. The reorder event names A, so the announcer returns before comparing B's old and new positions. A focused subtree's position change should be announced even when a sibling caused it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: position comparison is restricted to the explicitly moved node
- confidence: sure

## The headless announcer counts inactive stack tabs when checking a reorder
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: Bind an adapter as in the README without geometry. Show two stack tabs, set A as the explicit active tab, focus A, and reorder A after B. The active body remains the only shown sibling, but the announcement says position 2 of 2. The strategy can answer which tab is shown for both orders.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder checks ignore the strategy visibility query
- confidence: sure

## A move into an assigned page can announce the pane's position on its old page
- where: src/focus/announcer.ts:81 (bindAnnouncer)
- scenario: Move the focused pane from page 1 of a source container into an attached assigned-page container showing page 0. The destination has one pane on each page, and the moved pane is appended. At node.moved, it still carries page 1, so shownChildren excludes it and the headless announcement falls back to position 3 of 3. The destination's land hook then puts it on page 0, where it is second of two.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: synchronous move announcement precedes strategy landing
- confidence: sure

## A navigation override can focus a descendant of a zero-size container
- where: src/focus/resolve.ts:79 (acceptsOverride)
- scenario: Use a geometry host that reports a zero-size group and still has its child's last nonzero rect, as modeled in navigable.test.ts. A policy that selects the child succeeds if isPlaced is omitted or still true, while the geometric path excludes the entire group. The override should fall through when the same geometry shows the child's ancestor is unusable.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: override checks ancestor placement without checking ancestor bounds
- confidence: sure

## Navigation can enter a branch the host explicitly marks collapsed
- where: src/focus/navigable.ts:40 (navigableLeaves)
- scenario: A custom layout holds a recursive panel in a positive-width collapsed rail and reports isCollapsed for the panel. While the host still retains measured child rects, arrows and F6 can select those children because the branch only checks placement and dimensions. The host's explicit collapse report should exclude the branch just as it excludes an individually measured leaf.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: collapse metadata is consulted only for leaf candidates
- confidence: sure

## Closing a pane can leave focus empty when another focusable root still renders
- where: src/focus/successor.ts:63 (firstLeafDepthFirst)
- scenario: Close the focused standalone root while the other visible root is a focusable panel with a strip containing a visible, nonfocusable status widget. The fallback searches the widget, finds no candidate, and returns null. The root is itself eligible for focus and should take it when its subtree yields no candidate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural children block fallback to an otherwise eligible parent
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 6 findings, files read: 7 -->
