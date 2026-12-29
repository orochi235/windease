## A round-trip move can suppress a real reorder of the focused pane
- where: src/focus/announcer.ts:243 (announceReorder)
- scenario: With Editor focused in [Editor, Notes], use one store.transact to reorder Editor last, move it to another visible row, and move it back at the end of its original row. Editor ends at position 2 of 2. The pending move suppresses the reorder at transaction.end, then compares the final order to [Notes, Editor], the order after the reorder but before the first move, and stays silent. The net reorder from position 1 to position 2 should be spoken once.
- evidence: read
- severity: medium
- size: function
- cause: pending move suppresses the earlier comparison and uses a later baseline
- confidence: sure

## Headless announcements ignore drawers opened by an attached host's drag
- where: src/focus/announced-order.ts:28 (visibleOrder)
- scenario: Bind a headless announcer without a GeometrySource. In a measured strip with Editor, Notes and an empty Drawer, use a collapse policy with extent 0 at rest and dragTo 80, and set the host's drag to one Drawer accepts. Reorder the focused Editor while the drag is active. The host lays out Drawer open and navigation counts it, but the reorder announcement leaves it out of the total because the visibility query does not opt into the host's drag. Providing a geometry source that leaves activeDrag unspecified makes the same drawer count.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: visibility queries without geometry omit the host drag
- confidence: sure

## Merging host filters before clamping an assigned page drops tabs that a host draws
- where: src/focus/arrangement.ts:224 (arrangementOf, tiles)
- scenario: Draw one assigned pageStrategy(stackStrategy) with two hosts, no explicit page count, and stored page 2. Host A admits only Editor on page 0, so it clamps to page 0 and draws Editor. Host B admits only Logs on page 2 and draws Logs. The unscoped arrangement combines both hosts' admitted children and clamps that combined list to page 2. Its includes(Editor) and members() omit Editor, so captureStandings classifies Editor as excluded when it leaves even though a view draws it.
- evidence: read
- severity: medium
- size: design
- cause: page selection runs on a union of inputs instead of a union of per-host results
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
