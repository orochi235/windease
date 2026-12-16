## A data child's replacement drop rule loses the reorder default on its wrapper
- where: src/nuts/preset.ts:164 (withReorder)
- scenario: A dock uses an item template with strategy 'strip'. One data child supplies its own config.drop with split enabled, a stack wrap, and no wrap.config.reorder. Applying withReorder(preset, 'handle') makes that child's panes draggable by their handles. Dragging a pane from another strip onto an edge in that child creates a stack whose tabs cannot drag by their handles. The helper applies its wrapper default before the child's drop rule exists, even though it applies the mode to the child itself.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: defaults applied before template and child config are merged
- confidence: sure

## A pinned grid pane emits its reorder before acquiring its pin
- where: src/nuts/preset.ts:334 (presetToStore)
- scenario: Load a grid into a supplied store with a node.reordered listener that saves layout state. Start with children A and B, with B declaring pinned: 0 and cell: { col: 1, row: 0 }. The listener sees B move to slot 0 with its cell intact but getPinnedIndex(B) is null. The same load without the cell exposes the pin by the time the reorder event fires. A listener that reorders another child during that event can also displace B before the second call pins it, so B ends in a different slot from the declared one.
- evidence: read
- severity: medium
- fix: src/store/pins.ts, src/store/move/reorder.ts, src/nuts/preset.test.ts
- size: function
- cause: cell-preserving reorder and pin run as separate mutations
- confidence: sure

## Root placement passes the tree validator and produces properties for an unloadable preset
- where: src/nuts/preset.ts:182 (presetTree)
- scenario: Copy a pane's strip declaration to the root of a standalone preset and leave placement: { size: { w: 240 } }. presetTree returns the root, presetProperties reports a pane using placement.size, and presetToStore rejects the same preset because it has no parent. Consumers that display the merged tree or its properties should receive the same validation error.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: root placement is validated only during store loading
- confidence: sure

## A root can advertise automatic pruning or unsplitting that it can never perform
- where: src/nuts/preset.ts:458 (presetProperties)
- scenario: Give a root strip autoUnsplit: true or use a single-group Dockview layout whose root has autoPrune: true. The properties panel says the preset exercises that mechanic. After removing children down to one or zero, the root stays as it was because the settle path requires membership. The preset fields' comments also promise the behavior on any container. A root's flags should be excluded from the behavior report and their scope should be stated on the preset type.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: property counts ignore the membership requirement
- confidence: sure

## A partial lock override clears unrelated locks inherited from a boolean template
- where: src/nuts/preset.ts:62 (withTemplate)
- scenario: A strip's item template sets lock: true for its fixed panes. A data child sets lock: { resize: false } to make just that pane resizable. The child becomes movable and destroyable as well, because the template's boolean is replaced before it can be expanded into its supported lock axes. The same override retains the other locks if the template spells them out as an object, though the item template promises key-by-key overrides.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts
- size: function
- cause: lock merging handles only object-object input
- confidence: sure

## Initial focus accepts a tab whose body the layout withholds
- where: src/nuts/preset.ts:344 (presetToStore)
- scenario: Load a stack with tabs A and B, config.activeId: 'a', and data.initialFocus: 'b'. Neither tab is declared hidden, so the check passes. The store focuses B while the stack only places A. The same mismatch can occur under a zoomed strip. A preset should either reveal its initial focus target or reject the incompatible declaration before changing the store.
- evidence: read
- severity: medium
- fix: src/nuts/preset.test.ts, src/react/stories/presetCode.tsx
- size: design
- cause: validity checks use lifecycle flags and ignore layout visibility
- confidence: sure

## The strategy property row reports the active tab that loading has already replaced
- where: src/nuts/preset.ts:426 (presetProperties)
- scenario: Use the preset test's stack with config { activeId: 'b', fallback: 'next' } and b declared hidden. Loading chooses the next visible tab, but presetProperties prints activeId b as the strategy configuration exercised by the rendered preset. The property row should describe the effective initial selection or label the value as the original declaration.
- evidence: read
- severity: low
- fix: src/nuts/preset.test.ts
- size: function
- cause: config reporting reads the declaration before lifecycle fallback
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 7 findings, files read: 1 -->
