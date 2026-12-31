## Removing a nested declaration drops the inner desktop's live raise mode
- where: src/reconcile.ts:410 (scopedConfigPatch)
- scenario: Use a floating strategy wrapping a desktop. Start with a declared `inner: { cascade: 12 }` and update the live inner bag to `{ cascade: 12, raise: 'click' }` through the store. Clicking a tiled desktop window can now raise it. On the next render remove the `inner` declaration. Reconciliation removes the declared cascade setting and retains `raise` in its candidate inner bag, then flattens and drops it because forwardedOptions excludes container-level keys. Clicking those windows stops raising them. The live raise mode should survive in the inner scope.
- evidence: read
- severity: medium
- size: function
- cause: flattening drops surviving inner values that cannot be forwarded flat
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

<!-- done: 1 findings, files read: 8 -->
