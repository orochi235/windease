## Initial focus can land on a pane the strip leaves unplaced
- where: src/nuts/preset.ts:300 (presetToStore)
- scenario: A 300px-wide horizontal strip with `overflowMode: 'unplaced'` has two panes with `placement.size.w: 200`, and `data.initialFocus` names the second. Validation counts both panes because neither zoom nor maxItems limits the row. The layout places only the first, but the loader still focuses the second because the store focus operation checks lifecycle rather than placement. The loader should reject the offscreen target as it does for a pane withheld by maxItems.
- evidence: read
- severity: medium
- fix: src/nuts/preset-initial.ts
- size: design
- cause: focus validation uses count capacity without the layout's pixel budget
- confidence: sure

## A hidden container still produces a populated preset scenario
- where: src/nuts/preset.ts:374 (presetScenario)
- scenario: A preset has a hidden nested strip with a child that has no hidden flag. Calling `presetScenario(preset, nestedId)` returns that child in `items` and lets a scenario test lay it out. The React path returns before mounting the nested container's layout, as does `layoutTree`, so the flat scenario should refuse a container that cannot produce a visible pass. A container below a hidden ancestor has the same mismatch.
- evidence: read
- severity: low
- size: function
- cause: scenario checks child visibility without checking the container branch
- confidence: sure

## The preset type accepts placement on its parentless root
- where: src/nuts/preset.ts:128 (Preset.mechanics)
- scenario: Reuse a strip pane declared with `placement: { size: { w: 200 } }` as the mechanics root of a standalone preset. The assignment typechecks because roots and children share the same node type, then `presetTree` throws before the preset can be used. The root type should reject placement at the assignment, matching the constructor's parent-dependent placement type.
- evidence: read
- severity: low
- size: design
- cause: the root type exposes the child-only placement field
- confidence: sure

## Files read

src/nuts/preset.ts
src/nuts/turned-frame.ts

<!-- done: 3 findings, files read: 2 -->
