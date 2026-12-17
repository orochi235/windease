## A transaction that restores a pane's original order still announces a reorder
- where: src/focus/announcer.ts:239 (bindAnnouncer)
- scenario: Focus Editor in [Editor, Notes], then call reorderInParent(Editor, 1) and reorderInParent(Editor, 0) in one store.transact → both events arrive after commit, and the second event compares the transient [Notes, Editor] with the unchanged committed order and says "Editor moved to position 1 of 2". The position never changed between observable states.
- evidence: read
- severity: medium
- size: function
- cause: synchronous comparison of each event's previous order with the transaction's final order
- confidence: sure

## Published navigation loses headless layout information on a throttled store
- where: src/focus/strategy-visibility.ts:109 (notedLayout)
- scenario: Run a custom layout with runStrategyForContainer under a throttled Store and supply geometry whose rectOf still holds the outgoing pane's rectangle after a page change → the navigation projection looks up the published parent's frozen lifecycle view, while runStrategyForContainer records the live lifecycle. The strategy is missed, and navigation can select the pane that the current layout withholds.
- evidence: read
- severity: medium
- size: function
- cause: headless cache lookup uses the published machine wrapper as its key
- confidence: sure

## Headless focus projection drops the inputs used to produce the layout
- where: src/focus/strategy-visibility.ts:83 (noteHeadlessStrategy)
- scenario: A canvas host calls runStrategyForContainer with a custom strategy, its externally managed active-pane state, and an explicit viewport. After layout, closing the focused pane runs successor selection → shownChildren replays with the store's state or initialState instead of the state the canvas passed, so it can choose a pane the canvas did not place. The replay also drops the headless child filter, natural sizes, pointer, and layout drag.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: headless layout registration records only strategy and viewport
- confidence: sure

## Directional navigation ignores the strategy recorded by a headless layout
- where: src/focus/resolve.ts:130 (builtinResolve)
- scenario: A canvas host calls runStrategyForContainer with a strategy whose navigate returns null for the Right key at a logical boundary, then calls resolveNavigation with the store and geometry → the resolver skips the recorded strategy and moves right to a neighboring pane by geometry. Attaching the same strategy as a ContainerHost or passing it again in strategies honors the refusal.
- evidence: read
- severity: medium
- size: line
- cause: directional strategy lookup bypasses the headless registration
- confidence: sure

## A host-only drag opens a pane for layout but still excludes it from navigation
- where: src/focus/strategy-visibility.ts:359 (shownChildren)
- scenario: Set an attached strip host's drag to one accepted by a focusable empty drawer, with collapse({ dragTo: 32 }). Supply the drawer's 32-pixel layout rect through a GeometrySource with only rectOf → the strip still marks the rect collapsed, and shownChildren excludes it before isOpenPane can recognize the drag-open drawer. Supplying the same drag again through GeometrySource.activeDrag makes the drawer navigable.
- evidence: read
- severity: medium
- size: line
- cause: drag opening checks the explicit override instead of the resolved drag
- confidence: sure

## Directional navigation validates a choice against a different strategy from the one it consulted
- where: src/focus/resolve.ts:153 (builtinResolve)
- scenario: A canvas host registers a custom strategy under the store's "stack" strategy ID, draws multiple tabs side by side, and passes its registry in ResolveInput.strategies. The custom navigate chooses a visible second tab → canNavigateTo projects the built-in single-tab stack because the explicit registry never reaches the visibility check. It rejects the measured second tab even though the caller's strategy drew and selected it.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/focus/strategy-visibility.ts
- size: design
- cause: the explicit strategy registry reaches the hook lookup only
- confidence: sure

## Move announcements can assign a visible position to a collapsed arrival
- where: src/focus/announcer.ts:180 (bindAnnouncer)
- scenario: Focus an empty drawer, then move it into another canvas dock where the host lays it out as a collapsed rail. With a GeometrySource returning the rail's collapsed rect and isPlaced true, and no registered layout projection for the custom dock, the cross-parent arrival shortcut counts it in "position N of M". The same geometry excludes this rail from the position calculation for a reorder.
- evidence: read
- severity: medium
- size: function
- cause: moved-child shortcut bypasses usable-geometry checks even when geometry is known
- confidence: sure

## A failed departure hook erases all visibility constraints from successor selection
- where: src/focus/strategy-visibility.ts:409 (shownChildren)
- scenario: An attached custom paged strategy has persisted state and its depart hook throws when removing the focused pane. The real store keeps the prior state and commits the removal, but the projection returns undefined before running layout, so succession can focus the next sibling on a withheld page instead of a visible pane on the current page.
- evidence: read
- severity: medium
- size: function
- cause: the departure hook and layout share a single error fallback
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

<!-- done: 8 findings, files read: 9 -->
