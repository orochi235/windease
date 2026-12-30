## A keyboard arrow can reorder a hidden sibling without moving the focused pane
- where: src/move.ts:106 (reorderSlot)
- scenario: In a horizontal strip with child order [A, H, P], hide H and pin the visible P in the last slot. Move A right by keyboard. Navigation selects P, and the pin fallback accepts H's slot behind P. The commit gives [H, A, P], leaving the displayed order and A's strip position unchanged. The arrow should be inert when its only available slot makes no visible move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin fallback treats a hidden sibling's slot as a directional move
- confidence: sure

## Reconciling a changed cyclic inner config overflows the stack
- where: src/reconcile.ts:466 (configPatch)
- scenario: A custom strategy accepts a config whose inner option is a plain record containing a density field and an inner reference to itself. After registration, reconcile a rebuilt cyclic record with a changed density. Equality can compare the cyclic values, but configPatch follows the same inner edge repeatedly and throws RangeError. Custom strategy configs can use cyclic records in memory, as exercised by the cyclic options test, and the changed declaration should reconcile.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive option patching never tracks visited records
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

<!-- done: 2 findings, files read: 8 -->
