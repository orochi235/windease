## Navigation can select a pane withheld by an unbound strip or grid
- where: src/focus/navigable.ts:46 (isOpenPane)
- scenario: A non-DOM host lays out two visible panes with `runStrategyForContainer`, then zooms the strip to A. Its rectangle source still has B's previous positive measurement and supplies no optional placement flag. With no attached ContainerHost, navigation checks stack visibility only and accepts B's rectangle before consulting the strip projection. Cycling can focus B even though the strip now places only A. The same path admits a grid cell displaced by a new capacity limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy visibility is bypassed by the measured-rectangle fast path
- confidence: sure

## Explicitly ending a geometry drag leaves the visibility projection using the host's old drag
- where: src/focus/navigable.ts:49 (isOpenPane)
- scenario: A host attaches a collapse drag that opens an empty pane. At drag end, a geometry source already reports `activeDrag: () => null` while the host still holds the previous drag. The strategy's navigation items use no drag, but the visibility check omits the override and `shownChildren` uses the old host drag. A strategy whose layout places or withholds a sibling based on that open extent can still admit or reject that sibling using the old arrangement. Both paths should use the same drag.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: null drag override is dropped
- confidence: sure

## Partial geometry understates the sibling count in move announcements
- where: src/focus/announcer.ts:143 (bindAnnouncer)
- scenario: Move the focused Editor after Search in a destination whose layout projection shows both panes. A host supplies a positive rectangle for Editor and has yet to measure Search, so Search has a null rectangle and no placement or collapse flag. Editor is announced at position 1 of 1 because its measurement activates filtering for the entire order. With Search's placement still unknown to geometry, the visible projection should contribute Search and yield position 2 of 2. The reorder handler's measured filter has the same problem.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing geometry becomes exclusion once any sibling has geometry
- confidence: sure

## A headless strategy can supply focus candidates for an attached host that renders no panes
- where: src/focus/strategy-visibility.ts:101 (knownStrategy)
- scenario: Run a headless layout for a container, then attach a ContainerHost whose supplied registry has no entry for that container's strategy ID. The host computes an empty placed layout. When focus leaves another branch, successor selection can still choose a child in the empty host because the earlier headless strategy answers the visibility query. While attached, the host's missing strategy should yield no candidates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: attached registry miss falls through to a previously noted headless strategy
- confidence: sure

## Headless succession assumes a strategy departure hook updates persisted state
- where: src/focus/strategy-visibility.ts:324 (shownChildren)
- scenario: A headless renderer uses `runStrategyForContainer` and persists state for a strategy whose `depart` changes which sibling is shown. No ContainerHost is attached. Closing the focused child projects the hook's new state and can focus a sibling that only appears in that projection. The actual headless layout receives the unchanged persisted state because the store runs the hook through an attached host. Succession should project the state the renderer will receive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: departure projection applies a hook with no registered executor
- confidence: sure

## Reorder announcements evaluate the old order with the new placement filter
- where: src/focus/strategy-visibility.ts:263 (shownChildren)
- scenario: A host's `includeChild` filter excludes panes whose placement has `parked: true`. Its strip initially shows Search before the focused Editor. Call `reorderInParent` to move Search after Editor with `arrivalPlacement: { parked: true }`. Editor goes from second of two to first of one. The historical projection filters Search using its current parked record before applying the saved placement, so both orders appear to contain only Editor and the change is silent. A collapse policy reading placement via `getNode` also receives current placement during the historical projection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: historical placement is applied only to LayoutItem construction
- confidence: sure

## One focus scan repeats a full container layout for each measured sibling
- where: src/focus/navigable.ts:121 (navigableLeaves)
- scenario: Press F6 or an arrow key in a measured grid with hundreds of visible focusable items. Each candidate calls `canNavigateTo`, which calls `shownChildren` for the same parent. That projects every child and reruns the whole grid layout each time. A single keypress does at least quadratic work on a flat grid, and nested candidates also repeat ancestor layouts. The scan can reuse each parent's visibility result for that resolution.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no visibility reuse within one navigation scan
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
