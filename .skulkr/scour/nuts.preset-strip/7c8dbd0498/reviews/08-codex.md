## A child lock override can unlock every axis inherited from its item template

- where: src/nuts/preset.ts:62 (withTemplate)
- scenario: A strip sets `item: { lock: true }` to freeze its data panes. One data pane sets `lock: { resize: false }` to allow resizing. The object replaces the boolean wholesale, so that pane can also be moved and destroyed. The item's documented key-by-key override should preserve those inherited locks.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: lock merging only handles two object operands
- confidence: sure

## The properties summary reports locks that the store discards

- where: src/nuts/preset.ts:420 (presetProperties)
- scenario: Give an ordinary leaf pane `lock: { accept: true }`. The summary shows “Locked: 1 node,” but the pane has no container capability, so `createNode` drops the unsupported lock and the live preset has no locked node.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: the summary counts raw lock declarations before capability normalization
- confidence: sure

## Conflicting saved pin indices silently move one pane to a different slot

- where: src/nuts/preset.ts:303 (presetToStore)
- scenario: Load a strip with two children whose placements both declare `pinned: 0`, for example after combining two pane lists with saved pins. Both pass the per-child bounds check. The first holds slot 0 and the second silently pins slot 1 because runtime pin routing finds the next free slot. A saved-slot conflict should be rejected before populating a supplied store.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: numeric pin preflight validates bounds without checking sibling slot collisions
- confidence: sure

## Initial focus can land on a tab that the stack withholds

- where: src/nuts/preset.ts:242 (presetToStore)
- scenario: A two-tab stack declares `config: { activeId: 'editor' }` and `data.initialFocus: 'terminal'`. Both leaves pass lifecycle visibility validation since neither has `hidden: true`. Loading assigns the focus machine to Terminal, while the stack renders only Editor. The preset should resolve the initial focus against the displayed tree so it cannot start with focus on a withheld tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial focus validation checks lifecycle visibility alone
- confidence: sure

## An unset reorder option stays unset on drop-created wrappers

- where: src/nuts/preset.ts:150 (withReorder)
- scenario: A preset builder copies an optional reorder setting into both an existing container config and its `drop.wrap.config`, yielding `{ reorder: undefined }` when the option is omitted. `withReorder(preset, 'handle')` enables handles on the existing container, but a wrapper created by an edge drop receives `reorder: undefined` and its panes never get handle-based drag sources.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrap defaults test key presence while container defaults test the value
- confidence: sure

## The preset type permits container fields on leaves that the loader always rejects

- where: src/nuts/preset.ts:15 (PresetNode)
- scenario: A consumer builds a leaf with `{ id: 'pane', config: { gap: 8 } }`, a plausible mistake when moving configuration from a parent. It passes the public type check but every call to `presetTree`, `presetScenario`, or `presetToStore` rejects it. A preset type should require a strategy whenever container-only fields are supplied.
- evidence: read
- severity: low
- fix:
- size: design
- cause: one interface makes container-only fields independent of strategy
- confidence: sure

<!-- src/nuts/strip-scenarios.ts does not exist at frozen commit 061ccebb2d82e574e711767a220c25326c2011ed. -->

## Files read

src/nuts/preset.ts

<!-- done: 6 findings, files read: 1 -->
