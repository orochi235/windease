## Arrival ordinals exclude peers opened by the active drag
- where: src/focus/announced-order.ts:44 (reachableArrivals)
- scenario: A collapse policy opens an otherwise collapsed peer while the drag accepts it. Move the focused pane into that strip while the host still reports the drag. The tree projection counts the peer as resting and collapsed, so geometry cannot restore it even when it measures the open pane. The spoken ordinal should count the currently reachable peer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: active drag passed only to the geometry check
- confidence: sure

## Reorder announcements lose the old headless layout after a strategy swap
- where: src/focus/strategy-visibility.ts:222 (focusLayoutInputs)
- scenario: A headless renderer draws a custom strip with Editor and Terminal in child order but filters out Terminal. In one transaction, reorder Editor past Terminal and switch the parent to the built-in stack with Editor active. Editor was and remains the only visible pane. A geometry-free announcer loses the old headless note at the strategy change, so its historical projection falls back to lifecycle and counts Terminal. It announces a move to position 1 of 1 even though no visible position changed.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts, src/focus/announced-order.ts, src/focus/revealed.ts
- size: design
- cause: before-image retains the strategy ID but not its headless strategy and inputs
- confidence: sure

## A late-mounted view can take over arrow navigation for a different view
- where: src/focus/resolve.ts:134 (builtinResolve)
- scenario: Two ContainerHosts draw a parent. The first draws A and B using a strategy whose navigate hook selects B on Right. The second draws A alone and its strategy refuses Right, returning null. Resolve Right using the first view's A and B geometry and supplied registry. The last attached host wins over those inputs, so the second view's refusal blocks all navigation in the first.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: navigation picks the last attached host without identifying the source view
- confidence: sure

## Arrival ordinals omit peers assigned to the visible page in the same transaction
- where: src/focus/revealed.ts:78 (undrawnGeometry)
- scenario: A headless host uses an assigned pager and supplies geometry with isPlaced but without isCurrent. Move focused Editor into the visible page and patch an existing destination peer's placement.page from another page to the visible page in the same transaction. The committed layout shows both. The peer had no lifecycle, parent, config, strategy, or state change, so the wrapper treats its stale isPlaced=false as current and the move announces a position among too few peers.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: undrawn geometry tracks parent arrangement changes but omits child placement changes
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

<!-- done: 4 findings, files read: 12 -->
