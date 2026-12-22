## Distinct affordance depths collapse to the same paint layer
- where: src/paint-rank.ts:31 (placedPaint)
- scenario: In a plain Container, a custom strategy emits two overlapping controls at z=0.75 and z=0.25, with the higher control listed first and panes at z=0 and z=1. Both controls receive CSS depth 0, so the later, lower control paints above and intercepts the higher control. The numbers should determine their relative stacking regardless of list order. The fractional-pane branch also collapses all controls between the same pair of pane depths.
- evidence: read
- severity: medium
- fix: src/paint-rank.ts, src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: integer depth mapping only reserves pane layers
- confidence: sure

## Keyboard drop policies lose measurements from headless layouts
- where: src/move.ts:130 (policyWorld)
- scenario: A headless host uses runStrategyForContainer to draw content-sized panes with a natural measurement map. A destination strategy's canAccept checks the prospective panes' measured widths. ResolveMove and applyMove find the headless strategy, but its policy receives items without those measurements unless the caller supplies the same measurements again through naturalSizeOf. The policy can admit an oversized pane that it would reject with an attached ContainerHost drawing the same layout. Both incumbent and incoming measurements are affected, since itemsIn replaces the layout context's natural lookup with this lookup.
- evidence: read
- severity: medium
- size: function
- cause: measurement fallback only looks at attached hosts
- confidence: sure

## Applying a keyboard move can target a tab the supplied strategy has since withheld
- where: src/move.ts:114 (moveTargetIsShown)
- scenario: Pass a registry for an unhosted custom stack with shownChildren to resolveMove, and obtain a keyboard transfer plan toward its selected tab. Change the custom stack's selection without changing childOrder, then apply the plan with the same registry. The old tab remains lifecycle-visible and at the saved index. The visibility recheck cannot find the supplied strategy, so it accepts that tab and moves the pane even though a fresh resolution would exclude the old tab.
- evidence: read
- severity: medium
- fix: src/move.ts, src/focus/successor.ts
- size: function
- cause: visibility recheck drops the supplied registry
- confidence: sure

## Headless layout and navigation use different collapse inputs during a drag
- where: src/run-strategy.ts:61 (runStrategyForContainer)
- scenario: A headless strip host passes a live drag to runStrategyForContainer and uses the resulting placements for keyboard geometry. With collapse({ to: 0, dragTo: 80 }), a target that accepts that drag opens to 80 pixels in the drawing. The recorded headless inputs omit the drag, so focus navigation's projection uses the resting zero extent and can reject the pane the layout just opened. An attached host's projection can read its drag.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/focus/strategy-visibility.ts, src/focus/navigable.ts, src/focus/resolve.ts
- size: function
- cause: recorded headless inputs omit the active collapse drag
- confidence: likely

## Removing a nested config can overwrite an unchanged outer option
- where: src/reconcile.ts:292 (scopedConfigPatch)
- scenario: Use desktopStrategy(gridStrategy) with declared outer overflowMode 'clip' and inner overflowMode 'unplaced'. Set the desktop's live overflowMode to 'scroll' with updateContainerConfig. Remove the inner declaration while keeping the declared outer 'clip'. The flat reconciliation overlays the prior inner value over the prior outer value, diffs 'clip' against 'unplaced', and writes 'clip' back into the desktop. The unchanged outer declaration should preserve the desktop's live 'scroll' setting.
- evidence: read
- severity: medium
- size: function
- cause: nested declaration replaces the prior outer value in the shared-key diff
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
src/preview-outcome.ts
src/reconcile.ts
src/run-strategy.ts
src/same-config.ts
src/space.ts

<!-- done: 5 findings, files read: 16 -->
