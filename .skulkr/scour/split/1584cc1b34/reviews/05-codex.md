## Grid reconfiguration clears an inherited item cap when the new axis cap is inactive
- where: src/split/config.ts:41 (reconfiguredGridPatch)
- scenario: A grid root has two visible children and `maxItems: 2`. Split the root with `direction: 'grid', into: 2, cols: 2, config: { maxCols: 4 }` and one new ID. Explicit `cols` makes `maxCols` inactive, so it can legally coexist with the inherited cap. The split deletes `maxItems` anyway and the grid now draws and admits more than two items.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conflict detection ignores whether the dimension cap is active
- confidence: sure

## Strict split validates the wrapper's contents even when the parent withholds the wrapper
- where: src/split/limits.ts:93 (assertDrawn)
- scenario: Place a visible panel on page 1 of a mounted assigned pager, switch to page 0, then call a strict wrapping split on the panel with its last drawn size. The wrapper inherits page 1. The check counts it as drawn because its lifecycle is visible and the host has no includeChild filter. It then lays out the wrapper's interior in isolation and commits even though the parent withholds the entire wrapper. A strict operation that requires the replacement to be drawn should reject this state.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: host inclusion is treated as proof of layout placement
- confidence: sure

## Strict flatten skips the full-row fit check after a headless layout
- where: src/split/fit.ts:303 (flattenShortfall)
- scenario: In a 200px horizontal strip with `overflowMode: 'unplaced'`, draw two fixed 100px panes A and B with `runStrategyForContainer`. Hide B, then show and pin a third fixed 100px pane C. Split hidden B along x using its last drawn 100px slot and a 50px strict floor. A and C take the entire row and the new pane is unplaced. The split commits with the headless renderer, while the same sequence with a mounted ContainerHost rejects it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: viewport lookup skips the recorded headless layout
- confidence: sure

## Strict flatten sizes an empty sibling as closed while the mounted row holds it open during a drag
- where: src/split/limits.ts:118 (strictPane)
- scenario: In a filled horizontal strip 300px wide, let an empty sibling use `collapse({ to: 0, dragTo: 160 })`. Give the mounted host a drag that this sibling accepts. The other pane now has 140px. Split it with `strict.size` equal to that slot, `strict.rowSize` equal to the viewport, and an 80px width floor. Admission models the empty sibling at 0px and accepts. The rendered row holds it at 160px and needs at least 320px, so the two panes cannot fit at their floors.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: strict item projection drops the parent host's drag input
- confidence: sure

## Supplying rowSize bypasses the cross-axis padding check for a strict flatten
- where: src/split/fit.ts:245 (rowFlattenShortfall)
- scenario: Flatten into a horizontal strip with `padding: 15`, a 20px-high viewport, and no height floor. With `strict.rowSize`, both panes get zero height at y=15 and the split commits because their rects are within the viewport. The row's padding alone needs 30px. The other strict strip path explicitly rejects padding that exceeds the slot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the full-row path omits the padding budget check
- confidence: sure

## Strict split can write a minimum above an existing pane's maximum
- where: src/split/limits.ts:157 (strictLimits)
- scenario: Give a visible panel `maxSize: { w: 300, h: 60 }`. Wrap it in a horizontal split with a 300×160 slot and `strict.minSize: { w: 70, h: 100 }`. Admission checks only the width cap. The strip stretches the cross axis to 160px and admission commits a 100px height minimum on the 60px-capped panel. A later move into a vertical strip exposes the contradiction when layout caps the pane below its new floor. The same split on a hidden incumbent checks both axes and refuses the contradictory write.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: cap validation omits axes whose floors are still written
- confidence: sure

## Strict admission replaces a nested pane's settled floor with its old floor
- where: src/split/limits.ts:121 (strictPane)
- scenario: In a vertical root, put a horizontal strip B containing a 40px-minimum pane and an empty 120px-minimum subgroup. Use a collapse policy that closes the empty subgroup while B is directly under the root and lets it expand when B is nested. Wrap B horizontally with a new pane using a 160px-wide strict slot and a 40px requested floor. The pre-split derived width floor for B is 40px. The finished tree raises it to 160px, but admission overwrites that floor with the old 40px and commits. Rendering needs at least 200px for B and the new pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a captured derived floor overrides live derived limits
- confidence: sure

## Files read

src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts

<!-- done: 7 findings, files read: 7 -->
