## Initial focus can land on a pane the preset never shows
- where: src/nuts/preset.ts:275 (presetToStore)
- scenario: A stack declares activeId 'editor', has an inactive 'terminal' tab, and sets data.initialFocus to 'terminal'. Both tabs pass the lifecycle visibility check, so the store focuses 'terminal' while the stack still renders 'editor'. The requested initial focus should either select a shown pane or fail before mutating the supplied store.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus validation checks lifecycle but ignores strategy selection
- confidence: sure

## A data override can bypass the reorder default on a templated drop wrapper
- where: src/nuts/preset.ts:164 (withReorder)
- scenario: A mechanics container supplies item: { strategy: 'strip' }. One data child uses that template and adds config.drop with split enabled and a stack wrap that leaves reorder unset. withReorder(preset, 'handle') gives the inherited strip handle reordering, but a split drop that creates its stack wrapper gives the wrapper no reordering. The same drop declaration on the template itself gets the wrapper default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper defaults run before the template and data child's configs are merged
- confidence: sure

## The properties list advertises auto-pruning and auto-unsplitting on roots
- where: src/nuts/preset.ts:458 (presetProperties)
- scenario: Convert a Dockview layout whose root is a single group. Its root stack declares autoPrune, so Properties reports 'Auto-prune: 1 node', but removing its final tab leaves the root stack in place. Likewise, a root with autoUnsplit is counted despite having no parent to unsplit into. The properties list should count these policies only where the store can execute them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: capability counts ignore the parent requirement
- confidence: sure

## PresetNode permits container settings on leaves that every loader rejects
- where: src/nuts/preset.ts:15 (PresetNode)
- scenario: Move a shared config such as { reorder: 'handle' } onto a terminal pane and omit strategy because the pane has no children. The object satisfies PresetNode, but presetTree and all its consumers reject it. A leaf's declaration should reject container-only fields at type checking, while the item template can still supply a data child's strategy.
- evidence: read
- severity: low
- fix:
- size: design
- cause: one node shape types both leaf and container declarations
- confidence: sure

## A celled numeric pin announces the reorder before the pin exists
- where: src/nuts/preset.ts:334 (presetToStore)
- scenario: Load a grid with 'toolbar' first and 'editor' second, where editor declares pinned: 0 and cell: { col: 2, row: 0 }. A synchronous node.reordered listener on the supplied store sees editor at index 0 with getPinnedIndex(editor) returning null. The equivalent numeric pin without a cell installs the pin before notifying the reorder listener. A listener that records the reorder sees different pin state based solely on whether the pane has a cell.
- evidence: read
- severity: low
- fix: src/store/pins.ts, src/store/move/reorder.ts
- size: function
- cause: preserving the declared cell splits the reorder and pin into separate mutations
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 5 findings, files read: 1 -->
