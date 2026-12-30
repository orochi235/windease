## Updating a cyclic custom config under inner overflows the stack
- where: src/reconcile.ts:466 (configPatch)
- scenario: A custom strategy without wrapper metadata uses an `inner` options object with a self-reference under its own `inner` key and a numeric width. Reconcile the declaration once, then supply a rebuilt equivalent graph with width changed from 100 to 200. The equality comparison terminates and sees the width change, but the merge patch visits the same pair of nested bags repeatedly and throws a stack overflow instead of applying the width. The repo already exercises cyclic custom options in src/reconcile.test.ts.
- evidence: read
- severity: low
- fix: src/reconcile.ts
- size: function
- cause: recursive reserved-key merge lacks cycle handling
- confidence: sure

## Reconciling a class instance as the whole config strips its prototype
- where: src/reconcile.ts:176 (reconcileContainerConfig)
- scenario: A custom strategy reads a pure `width` getter on its config class, backed by a private field. Register it with `new Options(100)`, then reconcile a new declaration `new Options(200)`. Registration stores the instance and `strategyOptions` accepts it, so the first layout reads 100. Reconciliation diffs the instances as enumerable bags and sends an empty patch. The store spreads the old instance into a plain object, so the next layout reads undefined instead of 200.
- evidence: read
- severity: low
- fix: src/store/container.ts
- size: function
- cause: opaque top-level configs use the record merge path
- confidence: sure

## Flattening desktop config drops the icon layer's live raise policy
- where: src/reconcile.ts:418 (scopedConfigPatch)
- scenario: Use a desktop wrapping another desktop for its icon layer. Declare `{ inner: { drag: true } }` and have the host update the inner bag to `{ drag: true, raise: 'focus' }`. When the declaration becomes `{}`, reconciliation correctly removes the declared drag setting and keeps the host-written raise in its intermediate inner bag. It then deletes the bag and filters raise out of the flattened options. Focusing an inner desktop window no longer raises it. The undeclared policy should stay in the scope where `raiseModeFor` reads it.
- evidence: read
- severity: medium
- fix: src/reconcile.ts
- size: function
- cause: flattening discards live inner container keys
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
