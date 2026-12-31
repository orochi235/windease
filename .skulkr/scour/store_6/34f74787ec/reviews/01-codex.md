## A departure hook can move the new wrapper out of the slot it is meant to replace
- where: src/store/wrap.ts:495 (assertWrapIntact)
- scenario: Split a pane from one root onto a pane in a second root with edge 'start'. In the first root's depart hook, move the newly registered split wrapper to a third root. Both pane moves can finish and the identity checks pass, while slot.restore silently skips the relocated wrapper. splitInto returns successfully with both panes in the third root and the target's promised replacement absent from the second root.
- evidence: read
- severity: medium
- fix: None
- size: function
- cause: wrapper identity is checked without checking its parent
- confidence: sure

## Store node map iteration skips registrations made during traversal
- where: src/store/write.ts:295 (TruthNodeMap.#iterate)
- scenario: Iterate store.truth.nodes with forEach and register a second pane while visiting the first. The second pane is absent from the traversal, whereas ReadonlyMap.forEach visits entries added before traversal finishes. A keys iterator taken before registration also misses the new pane even if its first next() runs afterward.
- evidence: read
- severity: low
- fix: None
- size: design
- cause: iterator captures the entire key list at creation
- confidence: sure

## Wrapping both children of an auto-unsplit group dissolves the parent that owns the target slot
- where: src/store/wrap.ts:441 (moveIntoWrapper)
- scenario: Split pane A onto its sibling B in a two-pane nested strip with autoUnsplit enabled, as created by an earlier split. Registering the wrapper makes three children. Moving the two panes leaves just the new wrapper, so the second move auto-unsplits the old strip and lifts the wrapper into the grandparent. The split returns with the old strip gone, although splitInto promises the new group in B's slot under the same parent. The protection already used when replacing a sole target with an external source misses the two-sibling case.
- evidence: read
- severity: medium
- fix: None
- size: function
- cause: source-parent protection assumes only one departing child
- confidence: sure

## A new wrapped stack overwrites an explicit nested active tab
- where: src/store/wrap.ts:187 (stackNodes)
- scenario: Register floatingStrategy(stackStrategy) under 'stack' in the store and stack two visible, non-floating panes A and B with config { inner: { activeId: B } }. The wrapper's inner strategy reads B, but stackNodes checks only the top-level activeId. Its automatic arrival selection then writes A into inner.activeId. The equivalent top-level config for a plain stack preserves B.
- evidence: read
- severity: medium
- fix: None
- size: function
- cause: initial selection bypasses effective stack config
- confidence: sure

## Files read
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 4 findings, files read: 3 -->
