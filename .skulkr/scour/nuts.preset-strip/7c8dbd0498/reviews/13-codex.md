## A data-supplied drop rule erases the wrapper reorder default
- where: src/nuts/preset.ts:152 (withReorder)
- scenario: A strip supplies `item: { strategy: 'strip' }` and a data child supplies `config: { drop: { split: true, wrap: { strategyId: 'stack' } } }`. After `withReorder(preset, 'handle')`, the child strip gets handle reordering from its template, but the stack it creates on a split drop has no reorder setting. The wrapper should receive the same default as a wrapper declared on the strip itself.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Wrapper config is processed before the data child and template are merged.
- confidence: sure

## Reordering defaults skip containers introduced by data without a container template
- where: src/nuts/preset.ts:168 (withReorder)
- scenario: A strip declares a data-filled dock, with no `item` template, and `data.children.dock` adds a stack with two tabs. The documented `withReorder(preset, 'handle')` default reaches the dock but leaves the stack's tabs without drag handles wired by `config.reorder`. The explicit stack leaves `reorder` unset and should get the same default as an equivalent stack declared in mechanics.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Traversal ends at the mechanics tree and its item templates.
- confidence: sure

## Initial focus accepts a tab the preset does not display
- where: src/nuts/preset.ts:282 (presetToStore)
- scenario: A stack has two visible-lifecycle tabs, `editor` and `terminal`, with `config.activeId: 'editor'` and `data.initialFocus: 'terminal'`. The loader accepts the request and focuses `terminal` in the store, while the stack places only `editor`. The initial focus should identify a displayed pane, either by validating the intended selection or by making the requested tab active.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: design
- cause: Focus validation checks lifecycle visibility alone.
- confidence: sure

## Files read
src/nuts/preset.ts

<!-- done: 3 findings, files read: 1 -->
