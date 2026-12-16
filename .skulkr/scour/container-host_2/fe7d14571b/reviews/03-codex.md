## A depth click can reorder windows without applying the cascade holds
- where: src/container-host/placement.ts:173 (applyPlacements)
- scenario: Click Depth on a desktop whose implicit cascade includes a move-locked window that needs a holding patch. A synchronous node.reordered listener updates the desktop config, for example to set the next click's controls. The atomic callback has already changed childOrder when its write callback sees that the captured config is stale and returns. The locked window moves with the cascade even though the depth operation had calculated how to keep it in place.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/store/container.ts
- size: design
- cause: order published before the dependent placement writes
- confidence: sure

## A placement batch can overwrite strategy state changed by a synchronous listener
- where: src/container-host/strategy-calls.ts:281 (dispatchAffordance)
- scenario: A custom strategy's affordance supplies both placement patches and a state reducer. When the first placement changes, a synchronous node.placementChanged listener invokes a command that updates another field in the same strategy state. The outer dispatch then writes the reduction prepared before the listener ran. The command's update disappears even though the strategy installation and config never changed.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: prepared state committed without checking its base
- confidence: sure

## Raising a desktop window moves a shaded fallback window out of its cascade slot
- where: src/container-host/strategy-calls.ts:63 (holdRaisedPlacement)
- scenario: Configure desktopStrategy() with minimize: 'icon' and no inner strategy. Put an ordinary implicit window before an implicit minimized window, and raise the ordinary window. The minimized window renders shaded in the cascade. The host treats it as having no implicit position because the desktop float hook classifies it as an icon. Holding the raised window at its old coordinates removes one cascade slot, so the shaded window jumps from the second slot to the first. This also happens with a move lock on the shaded window.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop/layout.ts
- size: design
- cause: raise holds use icon flags instead of the window layer actually laid out
- confidence: sure

## A host filtered on a child container's order misses changes inside that child
- where: src/container-host/wire.ts:162 (wire)
- scenario: Give a headless parent host an includeChild predicate that shows a nested container only when its first child is a selected pane. Reorder the nested container's children. The reorder handler rejects the nested parent ID, and the catch-all subscriber sees the outer container record unchanged. The outer host keeps its old visible set even after notification until some unrelated input invalidates layout. Filtering on the child's allowsPinning flag similarly stays stale because container.allowsPinningChanged is absent from the synchronous subscriptions.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: filtered layout invalidation misses child container record updates
- confidence: sure

## The documented sticky placement formula drifts under zoom and omits trailing-edge sticking
- where: src/container-host/types.ts:40 (ContainerLayout.sticky)
- scenario: A binding follows the documented stuckRect(placement, inset, scroll) call using layout.scroll. At scale 2 with 100 screen pixels of scroll and a leading sticky child at the origin, the call offsets the child by 100 layout pixels, which renders as 200 screen pixels. The correct offset is 50 layout pixels. A trailing sticky inset also has no effect because the call omits the viewport. The built-in React binding converts the scroll through toLayoutScroll and passes the viewport.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: documented call mixes coordinate units and omits a geometry input
- confidence: sure

## Commands and landing hooks can receive obsolete collapse data for live children
- where: src/container-host/state.ts:124 (visibleItems)
- scenario: Under publication throttling, show a child in an empty nested container whose collapse policy gives it extent 0. Before that show publishes, issue a command on the outer host or move another child into it. Both hooks project the live resident list but resolve collapse through the published tree. They still get collapse.extent of 0 for the now-filled container. A command that calculates the next scroll position from the item extents, or a landing hook that seeds an incoming pane's position from those extents, saves obsolete geometry. Affordance dispatch uses resolveLiveCollapse for the corresponding live projection.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: truth item projection defaults to the published collapse resolver
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 6 findings, files read: 5 -->
