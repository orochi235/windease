## A delayed keyboard move can commit after its destination leaves the focus scope
- where: src/move.ts:124 (moveTargetIsShown)
- scenario: Resolve a keyboard move from one visible pane to another with a GeometrySource whose isInFocusScope accepts both. Before applying the saved plan, open a modal or narrow the host focus scope so that the target is outside it but still visible and in the same slot. Apply with the same geometry source. The target check still passes because it asks about layout visibility and lifecycle, so the pane moves across a scope boundary that fresh navigation would reject.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: apply-time target validation omits the geometry focus scope
- confidence: sure

## Reconciling an inner option bag breaks references to it used as collection keys
- where: src/reconcile.ts:496 (configPatch)
- scenario: A custom strategy receives config `{ inner: a, lookup: new Map([[a, 'compact']]) }`, with `a = { density: 1 }`. Reconcile to the same shape with a fresh `b = { density: 2 }` used as both `inner` and the key in the replacement map. The patch merges the live inner bag into a new object, while the replacement map still keys on b. The strategy's previously successful `lookup.get(options.inner)` becomes undefined even though both declarations share the same object between those fields.
- evidence: read
- severity: low
- fix: src/same-config.ts
- size: function
- cause: structural merge clones an option bag with observable identity
- confidence: sure

## Flattening a nested desktop drops its live click-to-raise setting
- where: src/reconcile.ts:267 (forwardedOptions)
- scenario: Use desktopStrategy(desktopStrategy()) with declared config `{ inner: {} }`. An imperative config update enables `raise: 'click'` in the inner desktop, and the next render drops the empty inner declaration by passing `{}`. Reconciliation finds the live inner raise mode but decides it can flatten, then filters the setting out as a container config key. The inner desktop stops raising on click even though the declaration never owned or removed that live setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flattening excludes a key the nested desktop reads independently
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
