## Move announcements can use the pane's old size in its new parent
- where: src/focus/announcer.ts:120 (bindAnnouncer)
- scenario: Shrink a focused strip pane to 0px, then move it into a flow sidebar that gives it a positive size. With publication throttled, the old zero-width rect can still be registered when the move microtask runs. The destination projection includes the pane, but the exception for stale parentage only runs when rectOf returns null. The announcement omits its position among the sidebar's visible children.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale source geometry used for the destination ordinal
- confidence: likely

## Reorder announcements disappear before geometry has been measured
- where: src/focus/announcer.ts:164 (bindAnnouncer)
- scenario: Bind an announcer to a host whose geometry source returns null until its first measurement. Focus the first of two visible strip panes and reorder it after the second before that measurement. Both panes are in the before and after strategy projections, but the geometry filter drops both and suppresses the announcement. The move handler already falls back to projected order when no sibling has geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown geometry treated as an unreachable pane during reorder
- confidence: sure

## Home and End can target the previous parent while a move is unpublished
- where: src/focus/resolve.ts:154 (builtinResolve)
- scenario: With a throttled store, move the focused pane from one strip to another and press Home while geometry and membership still reflect the old strip. The first/last cases use the old siblings and can focus one of them. The next/prev cases reject the same stale source because its published and live ancestor paths disagree.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing source eligibility check for sibling endpoints
- confidence: sure

## A promoted survivor can lose focus succession when its group's tab was selected
- where: src/focus/successor.ts:62 (isShownInAncestors)
- scenario: A stack has an earlier tab and a selected auto-unsplit group containing focusable panes A and B. Unregister focused A. The projected order replaces the group with B but leaves activeId pointing to the group, so the stack query falls back to the earlier tab and rejects B. Actual unsplit rewrites activeId to B. Focus can wind up nowhere, or on another branch, while B is displayed.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/split.ts
- size: function
- cause: replacement projection does not preserve the selected slot
- confidence: sure

## Hiding a pane removes its hidden slot from successor layout
- where: src/focus/strategy-visibility.ts:150 (shownChildren)
- scenario: A custom ContainerHost strategy uses its documented hidden input to reserve a strip for hidden panes and returns only placements that fit beside that strip. Hide the focused pane. Its lifecycle is already hidden when succession runs, but the projection drops it before constructing hidden slots. A pane can win focus in the extra projected space and then be unplaced by the host's actual layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hidden and removed departures share unconditional omission
- confidence: sure

## Focus succession falls back to a renderer the attached host does not have
- where: src/focus/strategy-visibility.ts:123 (shownChildren)
- scenario: Attach a measured ContainerHost whose registry omits grid, with a store node using strategyId grid. If the focused pane in another container closes, focus succession can pick a child of that grid because the built-in visibility fallback reports it as shown. The attached host's layout returns empty for the same container because its registry cannot resolve grid.
- evidence: read
- severity: low
- fix:
- size: function
- cause: headless strategy fallback overrides a mounted host's missing strategy
- confidence: sure

## A navigation hook cannot select a visible pane inside a sibling group
- where: src/focus/resolve.ts:137 (builtinResolve)
- scenario: A custom layout's Right hook routes an editor to a focusable inspector inside the adjacent group's chrome. The inspector has reachable geometry and satisfies the documented visible and focusable requirements. The resolver rejects it because the projected items contain the group ID and not its child's ID, and geometry may choose a different pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: undocumented direct-child restriction on strategy answers
- confidence: sure

## Successor visibility can include a stack tab with a zero-height body
- where: src/focus/strategy-visibility.ts:202 (shownChildren)
- scenario: An attached stack has a 28px header and is squeezed to 28px high in a resizable workspace. Closing the focused pane in an adjacent group can send focus to the stack's active pane. The fast visibility query returns the active ID without checking the body extent, and its result bypasses the measured-layout check that would reject the zero-height placement. The keyboard ring excludes that same pane.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: function
- cause: fast visibility query omits the stack body extent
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
