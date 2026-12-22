## Distinct affordance depths can collapse into reversed hit order
- where: src/paint-rank.ts:31 (placedPaint)
- scenario: A custom strategy gives two overlapping standalone controls depths 1.25 and 1.75 and returns the higher control first. With integer pane depths both controls become 1, so the later, lower control paints on top and gets the pointer. With fractional pane depths, any two control depths in the same gap likewise collapse. Strictly ordered controls should retain their order regardless of the order in the affordance array.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth levels omit affordances
- confidence: sure

## Keyboard admission drops measured sizes from headless layouts
- where: src/move.ts:131 (policyWorld)
- scenario: A headless host lays out a content-sized pane with a 160px natural width using runStrategyForContainer, then resolves a keyboard move with a destination canAccept that rejects a source wider than 100px. The strategy is found through the headless layout note, but the measurement lookup consults only mounted hosts and reports no natural width. A policy that allows unmeasured arrivals accepts this move at both resolution and commit even though the headless host measured the pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement lookup skips headless layout inputs
- confidence: sure

## Removing nested options can overwrite an unchanged outer option
- where: src/reconcile.ts:291 (scopedConfigPatch)
- scenario: A desktop wrapping a strip declares overflowMode 'scroll' both at the top level and inside inner. The host later updates the live inner overflowMode to 'unplaced' through updateContainerConfig. On the next render the declaration removes inner and keeps the desktop's overflowMode at 'scroll'. Reconciliation forwards the live inner value to the top level, then skips the outer declaration because it matches the previous nested declaration. The desktop receives 'unplaced', which it does not support, in place of its unchanged 'scroll' option.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening gives shared inner keys precedence over outer declarations
- confidence: sure

## Headless focus layout forgets the drag used to draw collapsed panes
- where: src/run-strategy.ts:61 (runStrategyForContainer)
- scenario: A headless renderer passes the documented drag argument to open an empty collapsed container during a drag, and the policy returns enough extent for its rect to be navigable. The renderer records the viewport, state, pointer and other layout inputs for focus, while the drag is used only for the immediate layout. Navigation reprojects from the note with no attached host to supply that drag and can treat the same expanded pane as collapsed.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: headless layout note omits collapse drag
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

<!-- done: 4 findings, files read: 16 -->
