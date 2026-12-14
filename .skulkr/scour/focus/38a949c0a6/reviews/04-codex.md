## Focus-driven raises announce a pane move inside an outer transaction
- where: src/focus/announcer.ts:66 (bindAnnouncer)
- scenario: In a desktop with raise: 'focus', wrap focusNode on a pane that is below another pane in store.transact for a host action. The inner 'raise' transaction emits no begin event because Store emits only outer transaction boundaries. The reorder is announced as a pane move even though the same focus change outside the outer transaction suppresses it.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts, src/store/events.ts
- size: design
- cause: inferring a reorder's cause from the outer transaction label
- confidence: sure

## Navigation skips a full-sized empty pane in a grid with shared tracks
- where: src/focus/navigable.ts:58 (navigableLeaves)
- scenario: Put a visible, focusable empty container in one cell of a 2-by-2 grid, with ordinary open panes in the other three cells and collapse() on the store. The grid keeps both of the empty pane's tracks open because each also holds an open pane. Despite the pane having a full-sized rect, navigation drops it based on the requested zero extent. It should remain reachable while the strategy actually places it at usable size.
- evidence: read
- severity: medium
- fix: src/layout/grid/layout.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: treating requested collapse extent as the actual placement
- confidence: sure

## Arrow and cycle navigation can return a pane that has already been destroyed
- where: src/focus/resolve.ts:36 (directional), src/focus/resolve.ts:82 (cycleOrder), src/focus/resolve.ts:73 (siblingsOf)
- scenario: With notifyMs throttling, render and flush a row with focus on A and B to its right, then unregister B and press Right before the next publish. The published tree and geometry still contain B, so the built-in resolver returns its id. FocusProvider calls focusNode(B), which throws NodeNotFoundError against the truth tree. F6 can do the same. A removed target should be skipped, as it already is when nominated by a strategy override.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: geometry candidates are used without checking current focus eligibility
- confidence: sure

## A navigation policy can move focus to an inactive stack tab
- where: src/focus/resolve.ts:202 (resolveNavigation)
- scenario: Bind a navigationPolicy to send a shortcut to a named editor. The editor is an inactive tab in a stack. Its lifecycle is still visible and it has a focus capability, so the policy wins even though the stack withholds its rect and there is no pane wrapper to receive DOM focus. A strategy returning that same id would fall through to geometry. The policy result should also fall through when the named pane is withheld.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: policy results bypass the geometry validation used for strategy results
- confidence: sure

## Root panes have no sibling navigation
- where: src/focus/resolve.ts:70 (siblingsOf)
- scenario: Register two parentless, visible, focusable panels and supply measurable rects for them. They participate in cycle navigation and have positions in rootIds, but next from the first root and first from the second always return null. The sibling intents should use root order for parentless panes, just as accessible names do.
- evidence: read
- severity: low
- fix:
- size: line
- cause: treating a missing parent as a missing sibling group
- confidence: sure

## Strategy navigation receives items without their collapse extents
- where: src/focus/resolve.ts:109 (builtinResolve)
- scenario: A custom strip strategy uses the same LayoutItem list to lay out panes and to find the next noncollapsed pane on an arrow press. With a closed empty dock between two panes, layout receives the dock's collapse field but navigate receives the dock without that field. If navigate tries the dock, its zero rect only triggers geometric fallback, which can choose a nearer pane in another root instead of the next pane in the strip. The hook should receive the collapse projection used by layout, including the active drag.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: bypassing the layout child adapter
- confidence: sure

## Focus succession can pick a pane withheld by strip zoom
- where: src/focus/successor.ts:55 (firstLeafDepthFirst)
- scenario: In one root, focus its sole pane. In a second root, use a strip with children B and C and set zoom to C. Close the focused pane in the first root. The fallback depth-first walk selects the earlier B, even though only C is placed and can receive platform focus. The successor should be C, as it would be with a stack showing C.
- evidence: read
- severity: medium
- fix: src/layout/zoom.ts
- size: function
- cause: fallback traversal handles stack selection but ignores strip zoom
- confidence: sure

## Moving into a stack announces a position from the previous layout
- where: src/focus/announcer.ts:21 (positionIn), src/focus/announcer.ts:59 (bindAnnouncer)
- scenario: With React geometry enabled, move focused pane A into a stack that currently shows B and has show: 'dropped'. The synchronous move handler always counts A and sees B's old measurable rect, so it can say "position 2 of 2". The store then activates A, leaving A as the only measurable pane. The spoken count should reflect the settled destination.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: combining committed child order with geometry from before the move
- confidence: sure

## A successor's automatic raise changes the name used for the departing pane
- where: src/focus/announcer.ts:54 (bindAnnouncer)
- scenario: Put three untitled panels in a desktop with raise: 'focus' and focus the last panel, whose accessible name is "panel 3". Close it. The previous panel succeeds it and raises past it before focus.successor fires, so the announcer reads the departing panel's new index and says "panel 2 closed". It should identify the pane by the name the user had before the handoff.
- evidence: read
- severity: low
- fix: src/store/focus/succession.ts, src/store/events.ts
- size: design
- cause: resolving the fallback name after the successor reorders siblings
- confidence: sure

## Cycle navigation can break spatial ties in publication order
- where: src/focus/resolve.ts:81 (cycleOrder)
- scenario: With notifyMs batching, dirty an existing destination parent, register A and then B in another parent, and move B to the dirty destination before flushing. The destination's older pending update publishes the linked B record before A's separate registration, reversing their insertion order in store.nodes. If A and B have the same x and y, as overlapping panes can, cycling breaks the tie B-before-A despite the creation-order contract.
- evidence: read
- severity: low
- fix:
- size: line
- cause: using published map insertion order as registration order
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts
<!-- done: 10 findings, files read: 7 -->
