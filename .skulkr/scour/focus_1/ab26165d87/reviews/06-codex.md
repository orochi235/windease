## An assigned pager directly inside the desktop icon layer is ignored when raising icons
- where: src/focus/arrangement.ts:55 (iconRanking)
- scenario: Use desktopStrategy(pageStrategy(desktopStrategy())) with minimize set to icon, then minimize two windows assigned to different pages. The inner desktop paints only the current page's icon, but iconRanking skips the first layer's assigned flag, so calling store.raise on the visible icon treats a higher-ranked icon on the other page as a peer and rewrites the visible icon's rank even though it is already topmost on its page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: first wrapper's page scope omitted
- confidence: sure

## A sibling leaving makes the announcer speak the pinned survivor's compacted slot
- where: src/focus/announcer.ts:278 (bindAnnouncer)
- scenario: Put Notes before focused, pinned Editor in Source, then use moveNode to take Notes to another container. The ruled silence for sibling departures applies, but the source's removal path emits node.reordered for Editor specifically because its pinned index had to shift from 1 to 0. The announcer treats that event as an explicit reorder and speaks “Editor moved to position 1 of 1”. The projected old order still counts Notes because the moved pane remains visible in the store.
- evidence: read
- severity: low
- fix: src/store/move/order.ts, src/store/events.ts
- size: function
- cause: compaction and explicit reorder share announcement context
- confidence: sure

## The roving tab stop can stay in a branch that navigation has made unreachable
- where: src/focus/navigable.ts:39 (hasReachableRect)
- scenario: Focus a fixed-size desktop pane inside a nested group, with another reachable pane outside it. Resize the group's strip slot below one pixel while the desktop pane retains its own usable layout rectangle and its wrapper remains mounted. navigableLeaves excludes the branch because the group is too small, but FocusProvider's hasReachableRect check only tests the desktop pane and its immediate layout. The focused pane keeps the roving tab stop inside the clipped group instead of handing it to the reachable pane.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: reachability check omits ancestor geometry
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
<!-- done: 3 findings, files read: 8 -->
