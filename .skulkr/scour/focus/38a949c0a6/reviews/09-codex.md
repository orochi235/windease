## Reordering the active tab announces a position among panes that are withheld
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: Follow the README's geometry-free bindAnnouncer example on a stack with visible-lifecycle tabs A and B and explicit activeId A. Focus A and reorder it after B. The event announces “position 2 of 2” even though A remains the sole shown pane and its shown position stays 1 of 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder position ignores strategy visibility
- confidence: sure

## A move into a strip counts a sibling with no reachable geometry
- where: src/focus/announcer.ts:82 (bindAnnouncer)
- scenario: Give the destination strip an existing visible sibling B whose measured width is zero, then move focused A after B. Strip's shownChildren includes both because it has no rectangles, and the move path announces position 2 of 2 even with geometry supplied. Reorder in the same strip excludes B and counts A as position 1 of 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected strategy visibility replaces measured sibling reachability
- confidence: sure

## A batch move predicts the focused arrival will become active even when another tab wins
- where: src/focus/announcer.ts:81 (bindAnnouncer)
- scenario: With B focused, call moveNodes([A, B], tabs) into a stack configured with show: 'dropped'. The listener projects B as the active arrival and announces it at position 1 of 1. moveNodes activates the first crossing pane A after the moved events, so B is withheld and has no shown position.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/events.ts
- size: function
- cause: single-arrival projection applied to a batch event
- confidence: sure

## Navigation enters descendants of a pane the host marks collapsed
- where: src/focus/navigable.ts:40 (navigableLeaves)
- scenario: A host publishes a collapsed 24px group rail and still has a usable rectangle for a child mounted under that rail. With isCollapsed(group) true, the leaf walk admits the child because it only applies the collapse check to leaves. A collapsed rail should block navigation into its subtree even when cached child rectangles survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse metadata is checked only at leaves
- confidence: sure

## A navigation override can select a child through a zero-size ancestor
- where: src/focus/resolve.ts:79 (acceptsOverride)
- scenario: A host shrinks a group to zero width while its child still has a previously measured usable rectangle. Its geometry source supplies rectOf and omits optional isPlaced. The default search skips the group, but a policy or strategy returning its child wins, so the arrow targets a pane the default search correctly regards as unreachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: override validation ignores ancestor rectangle size
- confidence: sure

## Next and previous cannot escape a withheld source pane
- where: src/focus/resolve.ts:155 (builtinResolve)
- scenario: Focus B on an assigned page, then switch to another page that shows its following sibling C. The page change leaves model focus on B. Resolving next from B returns null even though C is a reachable following sibling; resolving last from the same B can reach C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: next and previous require a reachable starting pane
- confidence: sure

## Focus succession can choose a group about to collapse to zero under throttling
- where: src/focus/successor.ts:46 (isShownSuccessor)
- scenario: Enable collapse() and lifecycle dwell. Put focusable group G before pane C in a strip and give G visible children A and B. Focus A, hide B, then hide A before B publishes. The successor lookup removes A from the projected layout but the collapse query still sees published B, considers G open, and chooses it. After publication G collapses to zero, leaving focus on an unreachable group despite C being available.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/layout-node-adapter.ts, src/collapse.ts
- size: function
- cause: truth-based succession uses published children for projected collapse
- confidence: sure

## A move into a stack that keeps its current tab announces a visible position for a withheld tab
- where: src/focus/announcer.ts:84 (bindAnnouncer)
- scenario: Move focused pane A into a stack that explicitly shows B and has no show: 'dropped' setting. shownChildren correctly reports only B, but the listener falls back to an order that forcibly includes A and announces “position 2 of 2” when appended. A moved, but it has no position among the shown siblings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a known withheld arrival falls back to an order that always includes it
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 8 findings, files read: 7 -->
