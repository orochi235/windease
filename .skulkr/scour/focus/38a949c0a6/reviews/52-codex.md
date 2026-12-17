## Directional navigation skips the strategy registered by a headless layout
- where: src/focus/resolve.ts:132 (builtinResolve)
- scenario: A canvas host lays out three panes using runStrategyForContainer with a custom strategy whose navigate hook selects C from A on Right. It then calls resolveNavigation with its measured rectangles, where B is closer on the right. The renderer already registered the strategy via noteHeadlessStrategy, but builtinResolve only checks the explicit strategies map and an attached host, so it picks B. The registered hook should select C.
- evidence: read
- severity: medium
- size: line
- cause: headless registry omitted from navigation lookup
- confidence: sure

## A headless focus projection lays out with different state from the renderer
- where: src/focus/strategy-visibility.ts:399 (shownChildren)
- scenario: A headless host uses runStrategyForContainer to render page index 1 with an externally managed pageStrategy state, leaving the store's state unset. It supplies the actual second-page rectangles to resolveNavigation. The recorded strategy and viewport make the projection authoritative, but it recomputes with the strategy's initial page-0 state and vetoes the measured second-page panes. Second-page panes should remain navigable.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: headless layout inputs only partially recorded
- confidence: sure

## A host-opened drawer is excluded when geometry omits the optional drag callback
- where: src/focus/navigable.ts:72 (isOpenPane)
- scenario: A ContainerHost runs a strip with collapse({ to: 0, dragTo: 120 }). Call host.setDrag with a drag the empty focusable drawer accepts and supply the drawer's resulting 120px rect through GeometrySource.rectOf. The host drag is found, but the visibility projection only recognizes drag-opened panes when navigationDrag is passed explicitly. It drops the drawer as collapsed, and the authoritative filter returns before isOpenPane can apply its drag-opening rule. The same rect is navigable when the caller redundantly supplies activeDrag.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: host drag and explicit drag follow different admission rules
- confidence: sure

## An atomic sequence of reorders announces the final position repeatedly
- where: src/focus/announcer.ts:227 (bindAnnouncer)
- scenario: A is focused in [A, B, C]. In one store.transact, reorder A to index 1 and then index 2. Both node.reordered events are delivered after commit. Each compares its own previous order with [B, C, A] and speaks position 3 of 3, since the two events have different previous-order arrays. One committed position change should produce one announcement. Reordering out and back in the same transaction can likewise announce a position that never changed at commit.
- evidence: read
- severity: medium
- size: design
- cause: per-event deduplication compares intermediate orders with committed truth
- confidence: sure

## Throttled navigation ignores the recorded headless strategy and viewport
- where: src/focus/strategy-visibility.ts:108 (notedLayout)
- scenario: Render a headless assigned-page container through runStrategyForContainer with a throttled Store, flush publication, and attempt navigation while a stale rectangle remains for an off-page pane. The registration stores the truth lifecycle as its WeakMap key, while published navigation supplies a frozen MachineView even after flushNow. The lookup misses and hasCurrentFocusLayout treats the page projection as unknown, admitting the stale rectangle. With the same current layout and geometry in an unthrottled store the page projection excludes that pane.
- evidence: read
- severity: medium
- size: function
- cause: cache keyed by machine view instead of machine identity
- confidence: sure

## A throwing departure hook lets succession focus an unplaced pane
- where: src/focus/strategy-visibility.ts:399 (shownChildren)
- scenario: An attached strategy lays out Editor and Preview and withholds Logs, the next sibling after Editor. Its depart hook throws when Editor closes and its persisted state stays unchanged, as the participant error handling permits. In the focus projection the same exception escapes to the broad catch, which returns unknown visibility. Succession therefore chooses Logs even though the unchanged strategy still places Preview. The projection should keep using the unchanged state to decide which pane is shown.
- evidence: read
- severity: medium
- size: function
- cause: departure-hook failure discards the whole visibility projection
- confidence: sure

## A provisional visibility query can veto the pane the full layout actually drew
- where: src/focus/strategy-visibility.ts:416 (shownChildren)
- scenario: Attach an assigned pageStrategy wrapping a custom strategy that uses the host pointer to choose which of two panes to place and omits the optional shownChildren hook. With the pointer present the inner layout places B, and the host supplies B's real rectangle. The page strategy's visibility query runs the inner layout without the pointer and returns A. The focus projection then runs the full layout with the pointer and intersects B with A, excluding B from navigation and succession. The pane drawn by the full layout should be eligible.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: page visibility query makes a placement decision with partial inputs
- confidence: sure

## Move announcements count a newly shown peer reported as collapsed
- where: src/focus/announcer.ts:183 (bindAnnouncer)
- scenario: A canvas host binds an announcer to geometry for a custom container with no registered visibility projection. In one store transaction it shows a collapsed focusable peer and moves the focused Editor next to that peer. Its geometry source reports isCollapsed(peer) as true and rectOf(peer) as null. The newlyShown branch counts the peer and speaks a position out of two, although the same peer would be excluded by measuredPeer on a later move. The collapsed peer should be omitted from the count.
- evidence: read
- severity: low
- size: line
- cause: newly shown peers bypass the explicit collapse check
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 8 findings, files read: 9 -->
