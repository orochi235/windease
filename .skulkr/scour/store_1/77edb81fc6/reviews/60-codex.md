## Raising a desktop icon can change its saved window rank without raising the icon
- where: src/store/focus/focus.ts:140 (raisedRank)
- scenario: In a desktop wrapping grid, minimize two windows into icons with `minimize: 'icon'`. Call `raise` on the earlier icon. The store assigns a higher rank as if the inner strategy stacked icons by rank. Grid lays them out in item order regardless of rank. Restoring the window then exposes the changed rank even though the raise did nothing in the icon layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: icon layout treated as a ranked window layer
- confidence: sure

## Raising a minimized window that fell back to a shade ignores real window peers
- where: src/store/focus/focus.ts:135 (raisedRank)
- scenario: Use desktop with `minimize: 'icon'` and a grid icon layer capped at one item. Fill the icon slot with an explicit icon, then minimize a window. The desktop paints the rejected icon as a shaded window. With an overlapping ordinary window above that shade, `raise(shadedId)` still treats the shade as an icon and excludes the ordinary window from its peers, so it can leave the shade covered.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: design
- cause: requested icon mode used in place of the resolved desktop layer
- confidence: sure

## Raising a floating pane over another fails when its tiled strategy is desktop
- where: src/store/focus/focus.ts:205 (raiseIn)
- scenario: Attach `floatingStrategy(desktopStrategy())` and overlap two equally sized panes with `placement.floating: true`. Raise the earlier pane. The store finds the inner desktop and writes a rank while preserving child order. The outer floating strategy assigns the panes their depths in child order and never forwards either to desktop, so the earlier pane stays behind.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: desktop detection ignores wrapper item routing
- confidence: sure

## Focus succession emits a raise for a slot that disappears before commit
- where: src/store/focus/focus.ts:179 (raisedOrder)
- scenario: In a placed row with `raise: 'focus'`, arrange children as A, B, C with C pinned last. Focus B, then unregister B with a successor policy that returns A. A already occupies the highest available slot in the surviving order [A, C]. The raise routes around C in the old three-child order, moves A into B's slot, and emits an A reorder from 0 to 1. B's removal puts A back at 0 in the same operation, so listeners receive a raise for an index A never occupies in the committed store.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: raise preflight compares against the departing pane's occupied slot
- confidence: sure

## Focusing the default tab emits an empty raise bracket
- where: src/store/focus/focus.ts:96 (wouldRaise)
- scenario: Give a visible stack children A and B, no explicit `activeId`, and `raise: 'focus'`. With no previous focus, focus A. The preflight sees that A can move in child order and opens a raise bracket. The execution guard then rejects the move because B would become the shown tab. Subscribers get a raise bracket even though no raise was possible. The separate case where a blur listener might act is absent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raise preflight omits the visibility check used during execution
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts

<!-- done: 5 findings, files read: 8 -->
