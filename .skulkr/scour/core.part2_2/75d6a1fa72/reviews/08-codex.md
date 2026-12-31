## Config equality drops updates that change whether options share an object
- where: src/same-config.ts:136 (configComparator)
- scenario: A registered strategy uses one shared sizing preset for both axes when options.width and options.height are the same object. Pass two independently created but equal presets to updateContainerConfig to select independent sizing. The store sees both subtrees as equal and retains the shared preset, so the strategy still uses shared sizing.
- evidence: read
- severity: low
- fix: src/same-config.ts, src/reconcile.ts
- size: design
- cause: pair tracking detects recursion without matching reference topology
- confidence: sure

## Split preview snapshots give null-prototype option dictionaries inherited keys
- where: src/same-config.ts:90 (snapshotConfig)
- scenario: A custom strategy receives an Object.create(null) dictionary of pane overrides in a hand-set split preview. For a pane named "constructor" with no override, a direct dictionary lookup is absent in the supplied config but resolves to Object in the preview's copy. The strategy can take its override branch in the preview only.
- evidence: read
- severity: low
- fix: src/same-config.ts
- size: line
- cause: plain record copies always inherit Object.prototype
- confidence: sure

## Focus succession predicts a departure using measurements from the wrong host
- where: src/showing.ts:315 (askHost)
- scenario: Attach two measured hosts to one container, with different viewport widths. A strategy's depart hook uses the old viewport to choose a surviving child in its shared state, and layout places only that child. The actual removal gives the hook the first participating host's departure context and commits its answer for both hosts. While choosing a successor, askHost calls the same first hook separately with each drawing host's viewport, then merges those incompatible predictions. A nearby surviving pane can receive focus even though both hosts will omit it once the shared departure state is committed.
- evidence: read
- severity: medium
- fix: src/showing.ts, src/collapse.ts, src/store/participants.ts
- size: design
- cause: the projection pairs a shared departure hook with per-view inputs
- confidence: sure

## A projected departure hook loses the live host's collapse drag
- where: src/showing.ts:318 (askHost)
- scenario: While dragging over an empty dock that opens for the drag, remove a focused sibling from the containing row. A registered depart hook reads the dock's collapse extent from the old row to pick a surviving pane. The normal successor projection has no navigation field, so the old row passed to the hook uses the resting extent. The committed departure context carries the attached host's active drag and gives the hook the open extent. A strategy that draws only the pane named by the resulting state can leave focus on the pane the projection picked but the commit withheld.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: departure input reuses the successor query's drag instead of the participant's drag
- confidence: sure

## Headless previews can resolve a nested strategy differently from the same layout at rest
- where: src/run-strategy.ts:64 (runStrategyForContainer)
- scenario: A ContainerHost supplies a registry with a custom nested strategy that reports a minimum width. Call runStrategyForContainer on that host's parent ID without a registry argument. Its resting layout inherits the attached host's registry when adapting nested items. Add a preview to reorder two sibling panes and the preview passes a store-only registry instead, so an unhosted nested container can lose the custom minimum width. The preview can squeeze the pane below the width the same layout preserves at rest and after the reorder.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: function
- cause: preview and resting layouts use different fallback registries
- confidence: sure

## Splitting a turned pane in a warped strip uses its projected width as its flat width
- where: src/split-fit.ts:94 (replacementSizingHints)
- scenario: In a horizontal center-aligned strip wrapped in a shrinking tilt warp, give a turned pane a fixed 200px main extent and a 60×120px turned footprint. If the warp draws its slot 150px wide, splitting it across the row takes that 150px width from the final layout and sets the wrapper aspect to 150:120. The inner strip still assigns 200px before warping, so the replacement asks for 160px crosswise before warping instead of the incumbent's 120px. The same warp then draws the replacement taller even though its outer main-axis allocation did not change.
- evidence: read
- severity: medium
- fix: src/split-fit.ts, src/store/replace-slot.ts
- size: design
- cause: post-warp slot extent feeds a pre-warp aspect
- confidence: likely

## Cached visibility survives a change to the nested strategy registry
- where: src/showing.ts:511 (layoutAnswerInputs)
- scenario: Lay out an unhosted parent with runStrategyForContainer and no explicit registry. Ask childrenShowing against truth twice, passing different registries that agree on the parent's strategy but provide different limits for an unhosted child container. A root strategy that withholds children whose minimum width does not fit should change its answer. The second lookup reuses the first answer because the memo records the root strategy and measurements but omits the registry used by layoutRow for descendant limits.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: line
- cause: nested strategy registry is missing from the memo key
- confidence: sure

## Files read

src/response-limit.ts
src/run-strategy.ts
src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts

<!-- done: 7 findings, files read: 7 -->
