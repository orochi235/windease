## Headless announcements ignore an active drag the container host already knows about

- where: src/focus/announced-order.ts:28 (visibleOrder)
- scenario: Attach a ContainerHost to a strip with a collapse policy that opens an empty drawer during an accepted drag. Set that drag with host.setDrag, as in the container-host collapse tests, and bind the announcer without its optional GeometrySource. Reorder the focused Editor past the open drawer. The announcer counts the strip as if the drawer were still shut, so it can suppress the move or speak the wrong ordinal. The host already has the drag input needed to count the drawer even without a geometry source.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: host drag fallback requires a geometry source
- confidence: sure

## Spatial navigation ranks panes using measurements marked stale for the published layout

- where: src/focus/resolve.ts:45 (directional)
- scenario: A host publishes a strip reorder and the geometry source still holds the preceding frame, with isCurrent returning false for that frame. Editor was between Search and Preview and now sits to the left of both. Before fresh geometry arrives, a Right intent with no strategy override still compares the old centers, skipping Search even when Search is the nearest pane on the new right. F6 can similarly cycle in the previous spatial order. A rect marked stale cannot establish a pane's position in the newly published layout.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: geometry currency checked for visibility alone
- confidence: sure

## A floating wrapper disables raising for desktop icons that still use rank

- where: src/focus/arrangement.ts:58 (iconRanking)
- scenario: Use desktopStrategy(floatingStrategy(desktopStrategy())) with minimize set to icon. Minimize two overlapping windows whose placement does not set floating, then call store.raise on the lower one. The floating layer forwards both projected icons to its inner desktop and preserves their depth, but iconRanking stops at the floating wrapper. raisedRank then refuses the raise, leaving the lower icon behind its peer even though its drawing strategy honors rank.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: wrapper option nesting used as a proxy for paint order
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
