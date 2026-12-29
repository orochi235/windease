## A config change before a round trip can make an unchanged position sound like a move
- where: src/focus/announcer.ts:195 (bindAnnouncer)
- scenario: Put focused Editor first in a strip with two visible siblings. Set the strip's maxItems to 2, then move Editor to a second strip and immediately back to index 0, all in separate synchronous store calls. The trip starts and ends at position 1 of 2, but its historical order is evaluated with the pre-config-change capacity. The announcer compares 1 of 3 to 1 of 2 and speaks a move.
- evidence: read
- severity: low
- size: function
- cause: burst-wide config history used as move-origin history
- confidence: sure

## Announcements without a geometry source ignore a drag the layout host is drawing
- where: src/focus/announced-order.ts:48 (reachableArrivals)
- scenario: Attach a measured ContainerHost to a destination strip with Notes and a drawer that its collapse policy holds at 0 px at rest and opens to 80 px during an acceptable drag. Set the drag on the host and move focused Editor into the strip while the drag is still active. A headless adapter registered with bindAnnouncer(store, adapter) reports position 2 of 2 even though the host draws the open drawer and Editor is at position 3 of 3. The geometry-free path asks for the resting layout, while the geometry path lets the host supply its drag when activeDrag is absent. The same omission applies to reorder ordinals and to checking a destination inside an open drawer.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: host drag fallback only enabled when geometry is supplied
- confidence: sure

## Assigned-page membership can exclude a tab an attached view is showing
- where: src/focus/arrangement.ts:220 (arrangementOf)
- scenario: Draw an assigned-page stack in two ContainerHosts. Give one host only the page 0 tab through includeChild and the other only the page 1 tab, then select page 1. The first host clamps to page 0 and displays its tab. Hostless arrangementOf().includes for that tab rejects it since the combined row has a page 1. Store departure handling uses that test to classify a tab that was showing, so it can put the page 0 tab in the excluded category even while its host draws it. Page membership must be computed with each host's admitted row before combining answers.
- evidence: read
- severity: medium
- size: function
- cause: page clamped against a union of host rows
- confidence: sure

## A stale zero-width rectangle keeps a newly opened pane out of navigation
- where: src/focus/navigable.ts:39 (hasReachableRect)
- scenario: Expand a strip pane from 0 px to 80 px in the published store while its geometry source still reports the old 0 px box and isCurrent returns false. The host's layout says the pane is open. The rectangle gate rejects it before withGeometry can honor the stale marker, so next and cycleNext skip it. This contradicts the documented GeometrySource contract that a measurement dated to an earlier arrangement cannot close a pane the current layout shows.
- evidence: read
- severity: medium
- size: function
- cause: unconditional size gate before geometry freshness check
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
