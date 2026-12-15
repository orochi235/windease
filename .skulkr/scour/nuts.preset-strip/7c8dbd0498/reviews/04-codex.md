## Invalid initial focus leaves a supplied store populated after the load throws
- where: src/nuts/preset.ts:265 (presetToStore)
- scenario: A caller loads a strip preset into an existing store with `initialFocus: 'editor'` after turning the editor leaf into a stack while retaining its ID. Every preset node is registered and shown before `focusNode('editor')` throws because the stack has no focus capability. Correcting the preset and retrying against the same store then hits duplicate IDs. Validate that the focus target is a leaf in the incoming tree before mutating the store.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: focus target checked after registration and visibility mutations
- confidence: sure

## Loading a saved pin can erase a grid child's saved cell
- where: src/nuts/preset.ts:259 (presetToStore)
- scenario: A grid preset declares children A then B, with B carrying `{ pinned: 0, cell: { col: 2, row: 0 } }`. The preset tree retains both keys, but loading it calls `setPinned`, which reorders B and clears its cell. The live grid and flat scenario then auto-place B instead of restoring its declared cell. If B already starts at index 0, the same cell survives.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: restoring a saved slot through a reorder that clears grid placement
- confidence: sure

## Earlier numeric pins can shift a later shorthand pin before it is applied
- where: src/nuts/preset.ts:259 (presetToStore)
- scenario: A strip declares A, B, C, with A set to `pinned: 2` and B set to `pinned: true` to hold its declared index 1. Moving A to index 2 first shifts B to 0, and the shorthand then pins B there. The two declarations can both be satisfied by loading C, B, A.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: implicit pin indices resolved against progressively reordered siblings
- confidence: sure

## Preset properties omit explicit cell placement used by grid presets
- where: src/nuts/preset.ts:302 (presetProperties)
- scenario: The Grafana grid preset supplies explicit `placement.cell` through the grid preset helpers. Those cells determine its layout, but the Properties panel omits them while listing other placement mechanics such as spans. Include explicit cells in the generated summary.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: line
- cause: placement summary keys omit cell
- confidence: sure

## The Properties panel reports pins that the loaded preset does not have
- where: src/nuts/preset.ts:353 (presetProperties)
- scenario: The existing preset test with `allowsPinning: false` and a child with `pinned: true` loads the child unpinned. The same input still produces a `placement.pinned` row counting that child. An explicit `pinned: false` also satisfies the property count even though it requests no pin.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: raw key presence counted without resolving pin semantics
- confidence: sure

## Leaf presets accept persisted container state that the loader discards
- where: src/nuts/preset.ts:27 (PresetNode)
- scenario: Removing the strategy from a child to turn it from a container into a panel while leaving its saved `state` passes the preset type. The Properties panel still advertises saved strategy state, while the loader silently skips it. The container-only fields `config`, `allowsPinning`, `autoPrune`, `autoUnsplit` and `item` can likewise be supplied to a leaf and have no effect.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: design
- cause: a single node shape allows container-only fields without a strategy
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 6 findings, files read: 1 -->
