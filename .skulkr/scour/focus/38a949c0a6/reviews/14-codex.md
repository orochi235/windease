## Move announcements count destination siblings that the host cannot reach

- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: A host binds the announcer with geometry, and the focused Editor is appended to a Sidebar containing one visible but unplaced sibling. Once the host reports Editor placed and its sibling unplaced, the move says "position 2 of 2". Reordering uses the supplied geometry to exclude that same sibling, and the move should likewise describe Editor as position 1 of 1.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: move positions omit the supplied geometry
- confidence: sure

## Unbinding from an announcement callback leaves later queued announcements active

- where: src/focus/announcer.ts:87 (bindAnnouncer)
- scenario: Move a focused pane and then move its new containing group in the same turn, so both IDs are still on the focus path when the microtask runs. The adapter calls the returned unsubscribe while speaking the first move. The drain still speaks the second move because it copied the pending IDs before unsubscribe cleared the set. Unbinding should stop further adapter calls.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: queued drain ignores teardown after taking its local snapshot
- confidence: sure

## Reorder announcements combine the new child order with old placement

- where: src/focus/announcer.ts:110 (bindAnnouncer)
- scenario: A strip with maxItems: 2 starts with child order [Editor, A, B] and publishes geometry for Editor and A. With Editor focused, setChildOrder changes the order to [B, Editor, A]. The synchronous event runs before the host replaces its geometry. The new strategy projection includes B and Editor, but the old geometry excludes B, so the announcement says Editor moved to position 1 of 1. The new layout puts Editor at position 2 of 2.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: both reorder projections use the same pre-update geometry
- confidence: sure

## A batched move out and back announces a relocation to the original parent

- where: src/focus/announcer.ts:81 (bindAnnouncer)
- scenario: In one store transaction move focused Editor from Sidebar to Main, then return it to its original Sidebar slot. The queued announcer deduplicates the events by ID and says Editor moved to Sidebar at its original position, even though the completed transaction leaves Editor where it started.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: function
- cause: move coalescing discards the initial parent and position
- confidence: sure

## A recursive pane loses keyboard entry when only its contents are nonfocusable

- where: src/focus/navigable.ts:50 (navigableLeaves)
- scenario: The only pane is a visible, measured focusable panel containing a shown nonfocusable child, such as a tool strip or informational panel. The traversal descends into the child, finds no target, then skips the parent unconditionally. FocusProvider therefore has no pane for its initial Tab stop and F6 has no target. The parent remains a usable target, as it is for ordinal navigation and successor fallback.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: descent suppresses the parent before checking whether it yielded a focus target
- confidence: sure

## A strategy can override directional navigation with a pane outside its container

- where: src/focus/resolve.ts:138 (builtinResolve)
- scenario: Two instances of a custom strategy share a navigate callback that returns a cached pane ID from the first instance. While navigating inside the second instance, the ID still has visible usable geometry, so the strategy wins and can jump to the old pane even if it lies in the opposite direction. The strategy hook is documented to return an item ID within this container. An ID absent from its items should fall through to geometry.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: line
- cause: strategy result validation checks focusability but skips membership in the supplied items
- confidence: sure

## Focus succession selects a collapsed rail that keyboard navigation excludes

- where: src/focus/successor.ts:47 (isShownSuccessor)
- scenario: A strip contains [Editor, empty focusable Sidebar, Logs] and its collapse policy holds Sidebar at 24 pixels. The strip marks Sidebar's placed rect collapsed, so the React geometry adapter reports isCollapsed true and keyboard navigation skips it. Hiding Editor still sends focus to Sidebar because strip.shownChildren admits the nonzero collapsed extent. Logs is the next open pane and should take focus.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: line
- cause: strip's projected successor visibility accepts held rails by extent while navigation rejects their collapse marker
- confidence: sure

## Ordinal and override navigation can target a subtree that is still published as hidden

- where: src/focus/resolve.ts:79 (acceptsOverride)
- scenario: With lifecycle dwell enabled, publish a hidden recursive group while retaining its children's cached rectangles in the GeometrySource. Then show the group and resolve navigation before the dwell expires. A policy returning its focusable child wins because truth now says the group is visible and an unmeasured ancestor passes canNavigateWithin. The geometric traversal still excludes that same hidden published branch. The override should also wait until the subtree is presented, while retaining the existing truth check that rejects pending hides and destroys.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: function
- cause: override eligibility uses truth for lifecycle and checks published ancestors for geometry only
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
