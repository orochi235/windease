## An unset reorder option on a templated child disables the preset default
- where: src/nuts/preset.ts:163 (withReorder)
- scenario: Call `withReorder(preset, 'handle')` on a strip whose item template supplies `strategy: 'stack'`. A content stack builds its config as `{ headerSize: 28, reorder: optionalMode }`, with `optionalMode` undefined. The helper puts the default on the template, then the content config overwrites it in `withTemplate`. The stack's panes lose drag handles. The same unset option on a mechanics stack gets the default, and an explicit `false` should still opt out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder default applied before the child config merge
- confidence: sure

## Preset initialization can focus a pane withheld by its layout
- where: src/nuts/preset.ts:274 (presetToStore)
- scenario: Load a two-pane stack with `activeId: 'editor'` and `data.initialFocus: 'terminal'`. Both panes pass the lifecycle check, so the loader focuses the terminal while the stack reports it unplaced and shows only the editor. An initial focus target should be shown, or the conflicting preset should be rejected before the supplied store changes, as it is for a lifecycle-hidden target.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: initial focus validation checks lifecycle visibility only
- confidence: sure

## Properties counts explicit opt-outs as active placement features
- where: src/nuts/preset.ts:442 (presetProperties)
- scenario: Give a floating container's item template `placement: { floating: true }` and a content pane `placement: { floating: false }` to keep that pane tiled. If it is the only pane, the Properties view still says `placement.floating: 1 node` even though the layout floats zero panes. The same count includes a desktop pane explicitly restored with `minimized: false`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: presence check used for boolean feature counts
- confidence: sure

## Properties omits icon placement and top-layer stacking used by the desktop corpus
- where: src/nuts/preset.ts:382 (PLACEMENT_KEYS)
- scenario: Build a desktop preset using the icon and top-layer helpers in `src/nuts/overlap-scenarios/helpers.ts`. The desktop strategy puts its icons through the inner layout and paints its top-layer windows ahead of ordinary windows. Properties has rows for minimized and floating panes but no rows for the declared `placement.icon` or `placement.layer` features.
- evidence: read
- severity: low
- fix:
- size: line
- cause: placement property list omits desktop keys
- confidence: sure

## Files read

src/nuts/preset.ts

<!-- done: 4 findings, files read: 1 -->
