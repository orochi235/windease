## Keyboard navigation lands on a collapsed rail through a rect-only geometry source
- where: src/focus/navigable.ts:28 (isOpenPane)
- scenario: An empty focusable sidebar uses the documented collapse({ to: 24 }) policy under strip. A core host supplies the drawn 24-pixel rect and omits optional isCollapsed. Navigation admits the sidebar because its collapse extent exceeds one pixel, while strip marks the same rect collapsed and the React geometry source excludes it. The sidebar should be skipped in either case.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: collapse extent used as a proxy for open state
- confidence: sure

## Closing a pane can hand focus to an unplaced pane in a shelf
- where: src/focus/successor.ts:46 (isShownSuccessor)
- scenario: In a shelf with overflowMode 'unplaced' and a 200×100 viewport, register Editor (100×100), Preview (200×150), and Logs (100×100) in that order with preferred sizes and focus. Preview cannot fit even after Editor closes. Shelf reports Preview unplaced and places Logs, but has no shownChildren hook. The successor check treats Preview as shown and focuses it before trying Logs.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/layout/shelf.ts
- size: function
- cause: unknown strategy visibility treated as confirmed visibility
- confidence: sure

## Move announcements count siblings excluded by the supplied geometry
- where: src/focus/announcer.ts:97 (bindAnnouncer)
- scenario: Move focused Editor into a CSS-flow Sidebar after a lifecycle-visible child hidden with display:none. The flow geometry has no usable rect for the hidden child, but the deferred move announcement says position 2 of 2 even though Sidebar has only one reachable pane. The reorder handler in the same binding honors the supplied geometry.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: deferred move handler bypasses geometry
- confidence: sure

## Batch reorders can announce a grid position that stayed unchanged
- where: src/focus/announcer.ts:124 (bindAnnouncer)
- scenario: Use a two-column, one-row grid with child order [A, B, Editor], where Editor is focused and explicitly occupies the second cell. Call moveNodes([Editor], grid, 1). The batch clears the explicit cell, but the new order [A, Editor, B] places A and Editor in their original cells. The batch reorder event carries no previous placement, so the announcer projects the old order with the cleared cell, sees [A, B] instead of [A, Editor], and announces that Editor moved. The equivalent single-node reorder carries the original placement and stays silent.
- evidence: read
- severity: low
- fix: src/store/move/move-nodes.ts, src/store/events.ts, src/focus/announcer.ts
- size: design
- cause: old order projected with post-batch placement
- confidence: sure

## A deferred move can announce a replacement pane that never moved
- where: src/focus/announcer.ts:91 (bindAnnouncer)
- scenario: Move a focused pane into Sidebar, unregister it, and register and focus a new pane with the same ID in another container in the same task. The move microtask finds focus in the replacement, looks up its new title and parent, and announces that it moved from the original pane's slot. Unregistering the original should invalidate its pending move announcement.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: queued move tracks ID without registration identity
- confidence: sure

## Sibling navigation can select a pane moved out of the sibling group
- where: src/focus/resolve.ts:147 (builtinResolve)
- scenario: In a throttled store, flush A and B as published siblings, then move B to another open container. Ask for next from A in a synchronous node.moved listener while publication is held and the host still reports B's old rect. The published row still contains B and canNavigateTo accepts it, so next selects B even though B is no longer A's sibling in truth. During the same listener navigableLeaves rejects the old parent-child link and excludes B from spatial navigation.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: sibling selection validates the pane without validating its live parent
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
