## A config change before a round-trip move makes the unchanged return slot announce as a move
- where: src/focus/announcer.ts:195 (bindAnnouncer)
- scenario: Focus the first pane in a grid that shows two of its three children. Increase the grid's capacity to three, then in the same synchronous burst transfer the focused pane to another container and back to its original index. With no geometry source, the return compares the original order against the grid config from before the capacity increase and announces “moved to …, position 1 of 3”. All three panes were already shown when the transfer began, so the out-and-back transfer left the focused pane at the same position among the same peers.
- evidence: read
- severity: low
- fix: src/focus/revealed.ts, src/store/events.ts
- size: design
- cause: deferred move compares against a baseline that predates the move
- confidence: sure

## Raising a minimized window skips the desktop rank used below a floating wrapper
- where: src/focus/arrangement.ts:58 (iconRanking)
- scenario: Use desktopStrategy(floatingStrategy(desktopStrategy())) with minimize set to icon. Minimize two overlapping desktop windows whose floating flag is unset. The outer desktop projects both to icons and the floating wrapper passes both to the inner desktop, which draws them in rank order. Call store.raise on the lower one. iconRanking stops on the floating wrapper's nested options edge and raisedRank returns without writing a rank, leaving the requested window underneath.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: icon rank lookup stops at an item-filtering wrapper instead of following the pane
- confidence: sure

## A headless announcer ignores the host's drag-open panes when counting positions
- where: src/focus/announced-order.ts:48 (reachableArrivals)
- scenario: Attach a measured ContainerHost to a strip containing an empty drawer and Notes. Configure the collapse policy with a zero resting extent and an open extent for accepted drags, and supply the host with a drag that opens the drawer. Bind the announcer without a GeometrySource and move the focused Editor to the end of the strip while the host still has the drag. The layout shows Drawer, Notes and Editor, but the announcer says position 2 of 2. The no-geometry path calls shownChildren without a navigation projection, so the visibility query omits the host's drag and counts the resting layout.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: no-geometry visibility queries omit the host's active drag
- confidence: sure

## Assigned-page stack membership loses tabs drawn by a host that clamps to a lower page
- where: src/focus/arrangement.ts:222 (arrangementOf)
- scenario: Draw an assigned pageStrategy(stackStrategy) container in two hosts. Filter one host to a single page-1 tab and the other to three page-0 tabs ordered First, Active, Next. Set state.page to 1, leave the configured page count implicit, and configure the stack with activeId Active and fallback next. The second host clamps to page 0 and shows Active. Hiding Active marks it excluded in captureStandings because arrangementOf pools both hosts' children before clamping. The second host falls back to First instead of honoring the configured Next.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: design
- cause: page selection is computed over a union of children rather than per host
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
