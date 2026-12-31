## A wrap can commit with a destroyed wrapper after a departure hook
- where: src/store/wrap.ts:488 (assertWrapIntact)
- scenario: Split two visible panes in a root with a departure hook. When the second pane leaves, the hook calls `store.truth.getNode(wrapperId)?.lifecycle.send('destroy')`. Raw destroy keeps the record and parent links. Both panes still pass the membership checks, so the non-strict split succeeds and commits with both panes under a destroyed container. An invalidated wrap should roll back like a wrap whose hook unregisters a pane.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: identity and membership checked without lifecycle state
- confidence: sure

## Iterating the live node map skips nodes registered during the traversal
- where: src/store/write.ts:295 (TruthNodeMap.#iterate)
- scenario: An app starts iterating `store.truth.nodes` to process its panes. Processing the first pane synchronously registers another pane, for example through a committed event listener. Maps visit entries appended before an iterator finishes, but this iterator captured the old keys and never visits the new pane. The same happens with `forEach` and with the unthrottled `store.nodes` alias.
- evidence: read
- severity: low
- fix: src/store/write.ts
- size: design
- cause: fixed key snapshot used to preserve progress across rollback
- confidence: sure

## Creating a wrapped stack overrides its explicitly selected tab
- where: src/store/wrap.ts:187 (stackNodes)
- scenario: Register `floatingStrategy(stackStrategy)` as the store's `stack` strategy and stack two visible, nonfloating panes from a strip with `config: { inner: { activeId: ontoId } }`. The wrapper correctly receives the nested config, but selection is considered explicit only when the outer bag has `activeId`. Forced stack-arrival selection then rewrites `inner.activeId` to the source, discarding the requested target selection. An unwrapped stack preserves the equivalent explicit setting.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: checks outer config instead of effective stack options
- confidence: sure

## Files read

src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 3 -->
