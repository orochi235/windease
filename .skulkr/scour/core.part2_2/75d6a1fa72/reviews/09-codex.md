## Rebuilt config can change which options share an object without reconciling
- where: src/same-config.ts:143 (configComparator)
- scenario: A custom strategy uses one sizing object for linked axes and two independent objects for unlinked axes, checking options.axes.x === options.axes.y. Re-render a preset from { axes: { x: shared, y: shared } } to { axes: { x: { step: 20 }, y: { step: 20 } } }, with shared also holding step: 20. Each pair compares equal, so the old declaration remains and the strategy still links the axes. A split preview whose config changes the same way likewise retains its old trial.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparison ignores alias topology outside collections
- confidence: sure

## Sampling preview options turns null-prototype dictionaries into ordinary objects
- where: src/same-config.ts:90 (snapshotConfig)
- scenario: Set a hand-authored split preview with a nested per-pane options dictionary made with Object.create(null). A custom strip may check whether a pane ID is in that dictionary before applying an override. For a pane named constructor with no override, the sampled dictionary suddenly answers true because the copy inherits Object.prototype. The same config passed to the real split keeps the nested dictionary and answers false.
- evidence: read
- severity: low
- fix:
- size: line
- cause: plain-record clone discards null prototype
- confidence: sure

## Stale geometry can veto a visible pane in a flow container
- where: src/showing.ts:748 (withGeometry)
- scenario: Change a placed container to flow rendering while a visible child was unplaced in its last laid-out page. Before the next measurement, a keyboard move checks that branch using geometry that returns false for both isCurrent and isPlaced for the child. Flow's tree answer is unknown, so the currency check is skipped and the old unplaced answer rejects the pane even though the current flow container admits it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: geometry currency check only covers open
- confidence: sure

## Visibility memo reuses answers across different nested strategy registries
- where: src/showing.ts:510 (layoutAnswerInputs)
- scenario: Query a headless strip with two supplied registries in succession. Both name the same strip strategy for the parent, but the second names a different strategy for a child container, with a main-axis cap below the minimum navigable width. The row adapter uses that registry to derive the child's cap. The visibility memo keys on the parent strategy and omits the effective registry, so the second query still treats the child as enterable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing registry in memo key
- confidence: sure

## Strict split overlooks reported overflow above and left of the viewport
- where: src/split-fit.ts:171 (placementShortfall)
- scenario: Register a custom renderer for a split that places all new panes inside its box but reports an additional 15 pixels of laid-out content to the left via overflow.left. The registered-renderer strict check accepts the split, even though the equally large overflow on the right, reported via overflow.w, is refused. Overflow.top is ignored in the same way.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fit check reads trailing overflow only
- confidence: sure

## Files read

src/response-limit.ts
src/run-strategy.ts
src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts

<!-- done: 5 findings, files read: 7 -->
