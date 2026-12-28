## A peer's current hidden geometry is ignored when a reorder admits it
- where: src/focus/announced-order.ts:101 (reorderedPeers)
- scenario: Reorder a three-pane strip with maxItems 2 so a new peer enters the projected pair next to the focused editor. A geometry source explicitly marks that peer's measurement current and reports it unplaced, for example because a headless host withholds its rendered box. The new-only branch counts the peer anyway and speaks an ordinal among two panes even though only the editor is reachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new-only peer branch ignores current placement geometry
- confidence: sure

## A placement-only reveal keeps a newly visible move peer out of the spoken position
- where: src/focus/revealed.ts:66 (rearrangedIntoView)
- scenario: Draw page 0 of an assigned pager with Notes assigned to page 1. In one transaction assign Notes to page 0 and move the focused Editor into the pager after Notes. If the headless geometry still reports Notes unplaced and supplies no currency method, the move speaks position 1 of 1 instead of 2 of 2. The placement change is tracked, but the stale-geometry check only considers changes to the parent's arrangement record.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prior child placements omitted from reveal projection
- confidence: sure

## Navigation ignores an assigned pager's visibility when it is registered on the store
- where: src/focus/strategy-visibility.ts:339 (hasCurrentFocusLayout)
- scenario: Register pageStrategy(stripStrategy) in StoreOptions.strategies and use a headless GeometrySource retaining boxes for both pages. After changing from page 1 to page 0, resolve next from a page-0 pane before measuring again. The pager's shownChildren already excludes the page-1 sibling, but navigation downgrades that answer to unknown and accepts the sibling's cached box. Passing the same registry to resolveNavigation preserves the pager's answer.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/showing.ts
- size: function
- cause: store registry omitted from current visibility checks
- confidence: sure

## A strategy change loses the old headless layout when comparing a return move
- where: src/focus/announcer.ts:202 (bindAnnouncer)
- scenario: Draw Editor and Notes using runStrategyForContainer with a custom strategy ID and stackStrategy, with Editor the active and focused tab. In one transaction move Editor out, change the source to a strip, and move Editor back to its original slot. The old layout showed Editor alone and the strip shows both. The old container record restores the ID, but the strategy change invalidated its only registration for focus projection. The historical order falls back to both visible children, so the move is silent.
- evidence: read
- severity: medium
- fix: src/focus/revealed.ts, src/focus/strategy-visibility.ts
- size: design
- cause: historical arrangement omits the drawn strategy and inputs
- confidence: sure

## Move announcements discard the layout host's active drag when judging collapsed geometry
- where: src/focus/announced-order.ts:45 (reachableArrivals)
- scenario: A host sets a drag that opens an empty drawer from zero to 80 pixels. Move the focused Editor into the drawer's parent while a geometry adapter still reports the drawer collapsed and has no optional activeDrag method. The tree projection uses the host's drag and admits the drawer, but the final geometry check uses resting collapse and omits it, understating the Editor's position or total.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry query omits the host drag fallback
- confidence: sure

## Multiple placement patches contaminate the transaction's historical reorder projection
- where: src/focus/announcer.ts:142 (bindAnnouncer)
- scenario: A host shows ordinary panes and shows icons only on the top layer. Notes starts ordinary. In one transaction set Notes to the top layer, then make it an icon, then reorder the focused Editor past a lifecycle-hidden sibling. Notes is visible at both ends, and Editor's audible ordinal and total are unchanged. When the first placement event is delivered, the announcer copies the final icon placement and rolls back only the layer key. That invented ordinary-layer icon is filtered out of the old order, so the announcer speaks a position change.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/patches.ts
- size: design
- cause: first event delta is reversed against final placement
- confidence: sure

## Focus succession rejects a promoted survivor based on a wrapper that is about to disappear
- where: src/focus/successor.ts:61 (isShownSuccessor)
- scenario: In a visible strip, create a nested group with autoUnsplit and two visible panes A and B. Before the group itself is shown, set initial focus to A and remove A, for example while reconciling a saved selection during setup. Store focus permits mounted ancestors and unregister projects B as promoted into the strip. The successor check still rejects B because its current ancestor is mounted, leaving focus empty or sending it elsewhere even though B becomes visible in the group's slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focusability walks the old ancestor chain before checking the promotion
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
src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 12 -->
