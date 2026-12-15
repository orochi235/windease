## Reparent announcements count panes the geometry says are unreachable
- where: src/focus/announcer.ts:93 (bindAnnouncer)
- scenario: Move focused Editor into a strip after a visible sibling whose cross-axis extent is zero. With a GeometrySource that reports that sibling's zero-size rect, the relocation says "position 2 of 2" even though Editor is the only reachable pane. The same binding excludes that sibling when announcing a reorder.
- evidence: read
- severity: low
- fix: none outside src/focus/announcer.ts
- size: function
- cause: relocation ignores supplied geometry
- confidence: sure

## A focusable container with only decorative children disappears from the keyboard ring
- where: src/focus/navigable.ts:76 (navigableLeaves)
- scenario: A visible, measured tray has the focus capability and one visible decorative child without it. The traversal descends into the child, finds no target, and unconditionally skips the tray. With no other pane, FocusProvider cannot give the layout its initial Tab stop, although the tray can take focus and succession already uses it as a fallback.
- evidence: read
- severity: medium
- fix: none outside src/focus/navigable.ts
- size: function
- cause: structural children suppress the container even when their subtree contains no target
- confidence: sure

## Next and previous reject a sibling anchor that first and last accept
- where: src/focus/resolve.ts:145 (builtinResolve)
- scenario: A host uses a visible nonfocusable section header as the anchor in the row [Editor, Header, Preview]. From Header, first resolves to Editor and last to Preview, but prev and next both return null. The documented sibling traversal can use Header's existing slot and skip ineligible destinations just as first and last do.
- evidence: read
- severity: low
- fix: none outside src/focus/resolve.ts
- size: line
- cause: next and previous apply destination-style eligibility to the anchor
- confidence: sure

## Closing a standalone pane skips the next root pane
- where: src/focus/successor.ts:94 (chooseSuccessor)
- scenario: Three shown standalone focusable root panes are registered in order Editor, Preview, and Console. Hide or unregister focused Preview. Focus jumps backward to Editor because the sibling scan only runs for members. The stated next-then-previous order would select Console, and ordinal navigation already treats these roots as siblings.
- evidence: read
- severity: low
- fix: none outside src/focus/successor.ts
- size: function
- cause: sibling succession has no root-order path
- confidence: sure

## Reorder announcements reconstruct old visibility using the new grid assignment
- where: src/focus/announcer.ts:120 (bindAnnouncer)
- scenario: Use a two-cell grid with child order [A, B, Editor] and give Editor an explicit cell. The grid shows A and Editor, since it reserves Editor's cell before auto-placement. Focus Editor and reorder it into the middle slot. The store clears its explicit cell and the grid still shows A and Editor. The announcer projects the old order with the cleared cell, thinks the old visible pair was A and B, and reports "Editor moved to position 2 of 2" even though that position was unchanged.
- evidence: read
- severity: low
- fix: src/store/move/reorder.ts, src/store/events.ts, src/focus/strategy-visibility.ts
- size: design
- cause: historical order is combined with current placement
- confidence: sure

## Navigation drops a rendered flow pane before the render-mode change publishes
- where: src/focus/navigable.ts:24 (isOpenPane)
- scenario: In a throttled store, render an open empty tray under a flow parent with collapse() installed. Switch the parent hint to placed mode through setHints while publication is pending. The flow measurement still supplies a usable rect and no collapse metadata. Navigation reads the placed hint from truth and uses the collapse policy to skip the tray even though the published parent and rendered tray are still in flow.
- evidence: read
- severity: low
- fix: none outside src/focus/navigable.ts
- size: line
- cause: collapse fallback reads a live render mode for published geometry
- confidence: sure

## Unbinding the announcer leaves cached pane titles in a retained cleanup function
- where: src/focus/announcer.ts:135 (bindAnnouncer)
- scenario: A non-DOM host binds announcements, focuses many distinct editor panes, unbinds, and keeps the cleanup handle in its host object. The cache has one title for every still-registered pane that blurred. Unbinding removes the listeners that would delete those entries, leaving the titles retained by the teardown closure's listener references even after all panes are unregistered.
- evidence: read
- severity: low
- fix: none outside src/focus/announcer.ts
- size: line
- cause: teardown never clears the blur-name cache
- confidence: sure

## A blur listener can erase the departing pane's accessible name before it is announced
- where: src/focus/announcer.ts:70 (bindAnnouncer)
- scenario: Bind the announcer, then install a focus-transition listener that unregisters a hidden editor on blur. Hiding the focused editor starts succession and caches its title on blur. The listener unregisters the editor before focus.successor fires, so node.unregistered deletes the captured title and the announcement substitutes the internal ID for the title.
- evidence: read
- severity: low
- fix: src/store/focus/succession.ts, src/store/events.ts
- size: design
- cause: unregister invalidates the name snapshot before the handoff event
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
