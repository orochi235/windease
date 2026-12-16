## Ordinary focus changes leave old accessible names cached
- where: src/focus/announcer.ts:96 (bindAnnouncer)
- scenario: In a long-lived store, open and focus a series of panels, then switch away and hide each while another panel is focused. Each ordinary blur stores a title, but hiding a nonfocused panel emits no successor event. The announcer retains an entry for every such panel until it is refocused, unregistered, or the announcer is unbound. The old name only needs to survive the departure that uses it.
- evidence: read
- severity: low
- fix: src/store/focus/succession.ts, src/store/events.ts
- size: design
- cause: all blurs cached for departure-only consumption
- confidence: sure

## A batch move omits other arriving panes from the spoken position
- where: src/focus/announcer.ts:140 (bindAnnouncer)
- scenario: Move two visible panels into a strip with one resident, with the focused panel last in the batch. When geometry still has a rect for the resident and neither arrival has a destination rect yet, the geometric filter exempts only the focused arrival. It announces position 2 of 2 even though the settled strip projection puts it at position 3 of 3.
- evidence: read
- severity: medium
- size: function
- cause: geometry lag exemption only covers the focused arrival
- confidence: sure

## The move announcement omits peers shown after the move in the same transaction
- where: src/focus/announcer.ts:156 (bindAnnouncer)
- scenario: In a strip with one measured resident and one hidden peer, run a transaction that moves the focused panel in ahead of the hidden peer and then shows the peer. The deferred announcement sees three projected panes, but the peer's rect is still missing and the move event already copied the newly shown set. It says position 2 of 2 instead of position 2 of 3.
- evidence: read
- severity: low
- size: function
- cause: newly shown peers snapshotted before the transaction finishes
- confidence: sure

## Keyboard navigation can enter an inactive page through an unmeasured group
- where: src/focus/navigable.ts:48 (isOpenPane)
- scenario: A headless host measures focusable leaves only and supplies the required rectOf method. Its attached assigned-page strategy with two groups switches from page 0 to page 1. Until the old leaf's rect is discarded, navigation can still select that leaf. The group has neither a rect nor a collapse result. Reachability returns early for the measured leaf and treats the group as open without asking the pager, even though succession uses the pager to exclude that group.
- evidence: read
- severity: medium
- size: function
- cause: missing placement metadata triggers strategy validation only for stacks or collapsed panes
- confidence: sure

## A sibling moving across containers can silently change the focused pane’s position
- where: src/focus/announcer.ts:115 (bindAnnouncer)
- scenario: In a plain strip with Notes before the focused Editor, move Notes to a second strip. Editor goes from position 2 of 2 to position 1 of 1 and keeps focus. The move listener returns immediately because Notes does not hold focus. A reorder of Notes that changes Editor's ordinal is announced, so equivalent changes to Editor's position receive different feedback.
- evidence: read
- severity: low
- size: function
- cause: move listener checks only the moved subtree
- confidence: sure

## Succession and keyboard navigation measure the one-pixel cutoff in different units
- where: src/focus/strategy-visibility.ts:244 (shownChildren)
- scenario: Fit a 1,000-pixel designed strip into a 500-pixel frame, with a noncollapsed sibling explicitly sized to 1 layout pixel. Hiding the focused pane can hand focus to that sibling because the succession projection sees width 1. Published geometry scales its width to 0.5, so the keyboard resolver excludes the same pane. A fitted layout can therefore automatically focus a pane its keyboard navigation considers unreachable.
- evidence: read
- severity: low
- fix: src/container-host/wire.ts, src/react/focus/usePublishGeometry.ts, src/focus/navigable.ts
- size: design
- cause: the shared threshold compares layout pixels on one path and rendered pixels on the other
- confidence: sure

## A custom visibility query is ignored as soon as its host has a viewport
- where: src/focus/strategy-visibility.ts:228 (shownChildren)
- scenario: Register a custom strategy that places a focusable pane full-size while its pure shownChildren query excludes that pane from focus eligibility. With the host attached before measurement, succession honors the query. After setViewport, succession ignores the query, infers eligibility from the pane's rectangle, and may hand focus to it. The documented query can return undefined when it needs layout, but the implementation uses layout even when the query has an answer.
- evidence: read
- severity: medium
- size: function
- cause: viewport presence bypasses the strategy's visibility query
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

<!-- done: 7 findings, files read: 9 -->
