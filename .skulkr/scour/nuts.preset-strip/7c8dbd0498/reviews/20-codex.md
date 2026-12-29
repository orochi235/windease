## A grid preset can put initial focus on an unplaced pane
- where: src/nuts/preset.ts:357 (presetToStore)
- scenario: Load a grid with `config: { cols: 1, maxItems: 1 }`, children `first` and `second` in that order, and `data.initialFocus: 'second'`. The initial focus check covers strip and stack but accepts this grid target. Both children are lifecycle-visible, so `focusNode` focuses `second`, even though the grid places only `first`. Initial focus should name an on-screen pane.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: function
- cause: initial focus validation skips grid capacity
- confidence: sure

## Stack properties report an activeId the loaded store never wrote
- where: src/nuts/preset.ts:492 (loadedConfig)
- scenario: A stack declares `activeId: 'a'` with hidden pane `a`, visible pane `b`, and no fallback policy. The loader keeps `activeId: 'a'` so the stack can return to that selection when `a` is shown. The Properties row says `activeId b`, presenting the display fallback as the persisted config.
- evidence: read
- severity: low
- fix:
- size: line
- cause: effective display selection substituted for stored config
- confidence: sure

## Preset mechanics accepts placement on a root that the loader rejects
- where: src/nuts/preset.ts:128 (Preset)
- scenario: Reuse a strip group with `placement: { share: 0.5 }` as the root of a standalone preset. It still typechecks as `Preset.mechanics`, but `presetTree` throws because a root has no parent. The root type should reject the parent-relative placement when the preset is authored, as `CreateNodeInput` already does for a parentless node.
- evidence: read
- severity: low
- fix:
- size: design
- cause: root and nested nodes share a type that permits placement
- confidence: sure

## Files read

src/nuts/preset.ts
src/nuts/turned-frame.ts

<!-- done: 3 findings, files read: 2 -->
