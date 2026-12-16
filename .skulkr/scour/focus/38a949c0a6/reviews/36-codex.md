## Rectangle-only navigation can enter a pane withheld by Strip zoom or Page
- where: src/focus/navigable.ts:47 (isOpenPane)
- scenario: A headless host supplies only rectOf and retains its measured rectangles until the next frame. Zoom a Strip containing A and B to A, or switch an attached assigned Page from A's page to B's. The withdrawn pane is still lifecycle-visible and has a positive old rectangle. Outside Stack, isOpenPane accepts it before checking strategy visibility whenever no collapse policy holds it. F6, arrow navigation and policy validation can all select the withdrawn pane during that interval.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: usable rectangle bypasses published strategy visibility
- confidence: sure

## Focus succession ignores a strategy's explicit eligibility query after measurement
- where: src/focus/strategy-visibility.ts:229 (shownChildren)
- scenario: A custom ContainerHost strategy draws an outgoing pane during a transition and returns only the incoming pane from shownChildren. With a viewport, closing the focused third pane can focus the outgoing pane because its placement is still large enough. The same query rules it out before the viewport is set. A concrete shownChildren result is the documented way to report eligible children.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presence of a viewport bypasses an explicit visibility answer
- confidence: sure

## A sibling shown later in the move's batch is left out of the spoken total
- where: src/focus/announcer.ts:140 (bindAnnouncer)
- scenario: A measured Strip destination has one pane. In a synchronous batch, move the focused editor into it, then register and show a third pane that the Strip can place. The deferred callback sees all three committed siblings. If geometry is still from before the batch, it counts the editor and the measured sibling but drops the third pane because the new-show set was copied at the move event. It says "position 2 of 2" for a pane at position 2 of 3.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: new-show snapshot taken before the rest of the batch
- confidence: sure

## A zero-size parent can produce a visible-position announcement
- where: src/focus/announcer.ts:55 (shownBranch)
- scenario: A rectangle-only host resizes a root to zero width, retaining model focus and its cached child rectangles. Reorder the focused child while the root is shut. shownBranch accepts the root because neither optional placement nor collapse method reports it withheld, then the announcer speaks a new visible position. Navigation rejects the same branch via the root's zero-width rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: announcement branch guard ignores measured extent
- confidence: sure

## Focus succession loses the host's child filter before measurement
- where: src/focus/strategy-visibility.ts:130 (shownChildren)
- scenario: Attach a ContainerHost with a custom strategy that implements layout but has no shownChildren hook. Its includeChild predicate skips Inspector between Editor and Search. Before the host receives a viewport, close the focused Editor. The early return treats Inspector as eligible even though the host will never pass it to layout. Succession can skip directly to Search using the filter it already has.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unknown strategy placement also discards known child exclusions
- confidence: sure

## A succession raise can collapse the pane that just gained focus
- where: src/focus/strategy-visibility.ts:177 (shownChildren)
- scenario: A measured Strip has raise: 'focus' and contains Editor, an empty focusable tool tray and Search. A collapse policy uses its documented getNode callback to collapse an empty tray when it is the last child of its parent. Hide Editor. Succession selects the tray and checks whether a raise would keep it visible. The layout sees the prospective order with the tray last, but the collapse policy still sees the current order with Search last. The raise passes and the real layout closes the focused tray.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: function
- cause: projected layout and collapse policy read different child orders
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

<!-- done: 6 findings, files read: 9 -->
