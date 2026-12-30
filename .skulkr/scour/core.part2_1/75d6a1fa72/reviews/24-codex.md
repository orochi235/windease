## Making a retained inner declaration explicit can undo a live edit
- where: src/reconcile.ts:369 (scopedConfigPatch)
- scenario: Use desktop(grid) with declared `{resizable:true, inner:{resizable:false}}` and a live outer `resizable:false`. Flatten the declaration to `{resizable:true}`. The reconciler keeps the live outer false and stores the declared true inside `inner`, as the existing reconcile test for this transition expects. Now change the live inner value to false and declare `{resizable:true, inner:{resizable:true}}`. The grid's declared value stayed true across the last two renders, but the reconciler writes true over the live false. It treats the value mismatch as evidence that the earlier flat declaration never reached the nested bag, even though it put that declaration there itself.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts if tracking scope ownership at the binding
- size: design
- cause: inferred declaration ownership from live value equality
- confidence: sure

## A headless keyboard move ignores the host's measured open state
- where: src/move.ts:223 (resolveMove)
- scenario: In a headless strip with no recorded viewport, use an empty, focusable tray and a collapse policy that returns zero for the tray. A custom host draws the tray open and supplies its positive rect and `isCollapsed(tray) === false` through `GeometrySource`. Arrow navigation from a normal sibling can select the tray. The same arrow through `resolveMove` rejects the tray before trying the reorder, since its separate truth visibility query treats the strip's inferred collapse state as final and never sees the host's measurement.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts if sharing the geometry-aware visibility check
- size: function
- cause: inconsistent visibility checks for navigation and moving
- confidence: sure

## Flattening a wrapper discards a live inner drop rule
- where: src/reconcile.ts:418 (scopedConfigPatch)
- scenario: Declare a desktop wrapping a grid with `{inner:{cols:2}}`. At runtime patch the desktop config with `{inner:{cols:2,drop:{cell:true,fit:'refuse'}}}` and no outer drop rule. The desktop hands the nested rule to the grid. Change the declaration to `{cols:2}`. The inner diff retains the undeclared rule, but flattening clears the inner bag and filters `drop` out of the outgoing options. The grid loses strict cell drops. Retaining an inner bag would preserve the grid's rule without turning it into an outer drop rule.
- evidence: read
- severity: medium
- size: function
- cause: container config keys excluded from flattening without checking for live inner values
- confidence: sure

## Files read
src/move.ts
src/node.ts
src/paint-rank.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/preview-outcome.ts
src/reconcile.ts

<!-- done: 3 findings, files read: 8 -->
