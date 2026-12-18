## Core pixel-ratio observer reads browser globals and binds a media-query listener
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: The canvas host in the headless guide subscribes to DPR changes in a browser → a core module reads window.devicePixelRatio and calls matchMedia and addEventListener. The browser reads and listener belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: DOM observer implemented in core module
- confidence: sure

## Headless focus checks use a different page from the one drawn
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: A canvas host lays out an assigned pager with explicit state { page: 1, inner: undefined } and leaves Store state unset, as the helper permits → the layout draws page 1, but the registered focus projection seeds page 0. Focus and directional moves can reject the pane that actually has a rect. Headless visibility should use the same state and projection inputs used to draw the container, including its child filter and content measurements.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: headless layout registration only retains strategy and viewport
- confidence: sure

## Keyboard moves skip the capacity check of a strategy already used by a headless host
- where: src/move.ts:123 (policyWorld)
- scenario: Lay out two visible containers with runStrategyForContainer, using grid with maxItems: 2 for the destination and showing two panes there. Call resolveMove with the resulting geometry and applyMove with default acceptance options → navigation knows about the headless grid, but admission only looks in an explicitly passed registry or an attached ContainerHost. The move can add a third pane even though the active grid's canAccept rejects it.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: line
- cause: admission ignores registered headless strategy
- confidence: sure

## Adding nested icon options can silently disable grid track handles
- where: src/reconcile.ts:206 (scopedConfigPatch)
- scenario: A desktop wrapping grid uses flat { resizable: true, cols: 2 } so both windows and grid tracks are resizable. Add inner: { cols: 2 } while keeping the outer settings → the scope migration copies grid-only keys, but resizable belongs to both strategies and is left solely at the outer scope. Grid stops receiving true even though the unchanged setting enabled it before the migration. Seed the inner scope with the formerly shared value when the new inner declaration supplies no replacement, without removing the desktop's copy.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: function
- cause: shared fields excluded from flat-to-nested migration
- confidence: sure

## Fractional affordance depths can paint on top of a pane above them
- where: src/paint-rank.ts:31 (placedPaint)
- scenario: A custom layout used through Container draws an overlapping pane at z: 1 and a click affordance below it at z: 0.75, with the other panes also at integer depths → placedPaint returns no mapping and the affordance layer rounds the control to 1. Controls render after panes, so the control covers the higher pane and can take its pointer events. Paint conversion should account for fractional control depths even with integer pane depths.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: fractional-depth detection only inspects pane placements
- confidence: sure

## An aborted strategy swap can erase the headless focus layout
- where: src/run-strategy.ts:55 (runStrategyForContainer)
- scenario: Draw a headless custom pager, then inside Store.transact swap its strategy, draw with the temporary strategy, and throw. An unthrottled store exposes the temporary strategy to the helper, which overwrites the headless entry for the same lifecycle. Rollback restores the original strategy and its installation token, but the entry still refers to the aborted installation and is rejected as stale. Navigation loses the original pager's visibility rules until the next draw. The original registration should survive rollback.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: strategy registration cache replacement bypasses rollback
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/run-strategy.ts
src/same-config.ts

<!-- done: 6 findings, files read: 14 -->
