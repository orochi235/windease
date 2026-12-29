## A reorder announcement can describe a newly registered pane that never moved
- where: src/focus/announcer.ts:238 (announceReorder)
- scenario: Focus Editor in a three-pane strip. In one transaction reorder Editor to the end, unregister it, then register, show and focus a replacement with the same ID at the end. The queued reorder compares the original order with the final order and announces that the replacement moved, even though the replacement was created in that slot.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/move/reorder.ts, src/store/move/order.ts, src/store/move/move-nodes.ts
- size: design
- cause: reorder context matches the focused branch only by ID
- confidence: sure

## An earlier reorder masks a later reorder of the pane that ends up focused
- where: src/focus/announcer.ts:286 (bindAnnouncer)
- scenario: In a strip ordered A, B, C with A focused, transact a reorder of A to the end, focus B, then reorder B to the end. The first event claims the strip's slot because A still exists in the strip. At transaction end its focus check fails and B's move goes unannounced, although B was focused during its own reorder and stays focused afterward.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the reorder queue keeps the first event per parent before matching final focus
- confidence: sure

## Omitting announcement geometry drops the attached renderer's active drag
- where: src/focus/announced-order.ts:29 (visibleOrder)
- scenario: Attach a measured strip host and use a collapse policy that opens an empty drawer under an eligible drag. With the drag active, bind the announcer without the optional geometry source and reorder the focused pane past the drawer. The drawer is drawn open but the position calculation uses the resting collapse projection and omits it. A geometry source with no activeDrag callback uses the host's drag and counts it.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: geometry-free announcements omit the navigation projection
- confidence: sure

## A floating wrapper can prevent ranked desktop icons from being raised
- where: src/focus/arrangement.ts:58 (iconRanking)
- scenario: Use desktopStrategy(floatingStrategy(desktopStrategy())) with minimize set to icon on the outer desktop. Minimize two ordinary windows without floating placement, then raise the lower one. The floating wrapper passes both icons to the inner desktop and preserves its placement depths. The ranking lookup stops at the wrapper boundary, so the store skips the rank write and the lower icon stays behind.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: ranking discovery rejects wrappers that filter items while preserving inner depths
- confidence: sure

## A sibling's departure can turn an unrelated reorder into a spoken move
- where: src/focus/announced-order.ts:29 (visibleOrder)
- scenario: With Editor focused and first in a visible strip ordered Editor, Notes, Logs, reorder Logs ahead of Notes and move Notes to another strip in the same transaction. The reorder leaves Editor first among the surviving peers. The historical projection still counts Notes because it is visible in its new parent, so Editor is announced as moving to position 1 of 2. Hiding Notes instead already gives the intended silence because the historical projection excludes it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the prior reorder projection counts visible nodes that have left the parent
- confidence: sure

## A hint change can erase the prior position used for a reorder announcement
- where: src/focus/announcer.ts:245 (announceReorder)
- scenario: In a measured fill strip ordered Rail, Editor, Notes, Logs, cap Rail at maxSize.w = 0 and focus Editor. In one transaction raise Rail's width cap to 80 and move Logs ahead of Notes. Editor goes from first of three reachable panes to second of four. The prior projection uses Rail's new hints, sees four panes in both orders, and stays silent. The equivalent expansion through a placement size is tracked and announced.
- evidence: read
- severity: medium
- fix: src/focus/revealed.ts, src/showing.ts
- size: design
- cause: prior arrangement tracking omits node hints
- confidence: sure

## A strategy's valid navigation result is discarded when its destination lacks a geometry sample
- where: src/focus/resolve.ts:175 (builtinResolve)
- scenario: A headless host lays out two visible focusable panes and its strategy's navigate hook returns the second pane for Right. The caller's GeometrySource has a rectangle only for the first pane, since the second has yet to be measured in the shared coordinate space. The layout hook contract in src/layout-types.ts requires the winning ID to name a visible focusable node, which the destination does. The resolver nevertheless discards it and the geometric fallback also skips it.
- evidence: read
- severity: low
- fix: src/focus/navigable.ts, src/layout-types.ts
- size: function
- cause: strategy results use the geometric fallback's measurement requirement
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

<!-- done: 7 findings, files read: 8 -->
