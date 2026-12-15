## Move announcements count panes the supplied geometry says are unavailable
- where: src/focus/announcer.ts:92 (bindAnnouncer)
- scenario: A headless host supplies geometry and marks a destination sibling unplaced, or gives it a zero-width rect. Move the focused editor into that destination after the sibling. For a custom strategy without a shownChildren hook, the binding says “position 2 of 2,” even though the editor is the only reachable pane. Reordering in the same destination already uses the supplied geometry and excludes the sibling.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: move path drops geometry
- confidence: sure

## Sibling navigation and policy overrides can select a pane whose show is still withheld
- where: src/focus/resolve.ts:79 (acceptsOverride)
- scenario: Give two siblings fixed bounds in a headless host and configure lifecycle publication dwell. Show the second sibling while the first is focused, leaving the second published as mounted. During the dwell, next or a navigation policy choosing the second returns it because isFocusable checks truth, while cycleNext and directional candidate traversal still exclude it based on its published lifecycle. All these actions use the same geometry and should agree that the second pane still has no published visible representation.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/focus/successor.ts
- size: function
- cause: published traversal with truth eligibility
- confidence: sure

## Reorder announcements combine projected order with the previous layout's placement
- where: src/focus/announcer.ts:110 (bindAnnouncer)
- scenario: In a strip capped at two panes, start with visible A and B and withheld C, with focus on A. Reorder C to the front. The strategy projection correctly says C and A are now shown, but the synchronous event still sees the binding's previous geometry, which says C is unplaced. The announcement gives A as position 1 of 1 even though the new layout has A at position 2 of 2.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: mismatched layout snapshots
- confidence: sure

## Focus succession can select a grid pane the host cannot place
- where: src/focus/successor.ts:46 (isShownSuccessor)
- scenario: Attach a ContainerHost to a grid with maxItems: 1 and two visible children. The first child is decorative and the second is focusable. Hide the currently focused panel in another root. The grid has no shownChildren hook, so the depth-first fallback skips the decoration and focuses the second child, although it is in the grid's unplaced result. Succession should skip that child and keep searching or leave focus empty.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/layout/grid/strategy.ts
- size: design
- cause: unknown strategy visibility treated as shown
- confidence: sure

## Directional navigation still runs the old strategy after switching a container to CSS flow
- where: src/focus/resolve.ts:115 (builtinResolve)
- scenario: Register a custom strategy whose navigate hook returns null for Right, then switch that container to hints.render: 'flow' while retaining the registered strategy ID. With two CSS-flow panes side by side, Right still stops at the old hook's refusal. Flow mode promises navigation from measured rectangles and takes precedence over the registered strategy.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: line
- cause: strategy lookup ignores render mode
- confidence: sure

## A strategy navigation hook can send focus outside its container
- where: src/focus/resolve.ts:138 (builtinResolve)
- scenario: Reuse a strategy that chooses a named pane such as preview, and mount it in a container where that ID belongs to an unrelated root. Returning preview from the hook wins if that external pane is visible and measured, even when a sibling lies directly to the right. The strategy hook's contract limits its answer to an item it received, so the external ID should fall through to geometric navigation.
- evidence: read
- severity: medium
- fix: src/focus/resolve.ts
- size: line
- cause: no item membership check for strategy answer
- confidence: sure

## A collapse policy can remove a visible CSS-flow pane from keyboard navigation
- where: src/focus/navigable.ts:26 (isOpenPane)
- scenario: Enable collapse() for placed docking zones in a workspace with a CSS-flow root. Give an empty focusable container under the flow root a normal CSS width and height. React's flow measurement supplies the real rect with unknown collapse metadata. The resolver applies the policy anyway, removes the pane from F6 and directional navigation, and disagrees with both the CSS layout and focus succession's flow handling.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: line
- cause: collapse fallback ignores the parent's render mode
- confidence: sure

## An unbound announcer can still speak during the event that unbound it
- where: src/focus/announcer.ts:73 (bindAnnouncer)
- scenario: A headless host registers a focus.successor listener that tears down the current focus binding when the editor closes, then installs bindAnnouncer. When the editor closes, the host listener unsubscribes before the announcer's turn, but the emitter is walking a snapshot of listeners, so the announcer still calls the disposed adapter. Teardown should silence its callbacks even during that emission.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts
- size: line
- cause: callback delivery lacks a teardown guard
- confidence: sure

## Focus succession selects a collapsed strip rail that keyboard navigation skips
- where: src/focus/successor.ts:46 (isShownSuccessor)
- scenario: Use a strip with a focused editor, an empty focusable dock, and a visible preview in that order. Configure collapse({ to: 24 }). Hide the editor. Strip's shownChildren keeps the dock because its collapse extent exceeds the minimum, so succession focuses the dock. Strip's placement marks the same dock collapsed, which makes the React geometry source and navigableLeaves exclude it. The successor should be the preview under the same eligibility rule.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts, src/focus/navigable.ts
- size: function
- cause: extent and collapse metadata give different eligibility
- confidence: sure

## Unplaced children can remove their visible parent from the focus cycle
- where: src/focus/navigable.ts:50 (navigableLeaves)
- scenario: Give a focusable panel an assigned-page container and put all its children on page 1 while it shows empty page 0. The panel itself is placed and measured. Its children are lifecycle-visible, so the walk enters their branch and skips the panel. Every child is then excluded as unplaced, leaving no focus stop for the whole visible panel. The panel should remain in the cycle as it does when its children are hidden.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: branch classification ignores placement
- confidence: likely

## Files read

src/focus/announcer.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 10 findings, files read: 7 -->
