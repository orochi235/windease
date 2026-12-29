## Collapse projection seeds strategy state even when the saved state is null
- where: src/collapse.ts:267 (replacementRename)
- scenario: A custom parent strategy uses null as a saved mode, supplies an initialState with a different mode, and has renameChild carry that mode across an auto-unsplit. A collapse policy reading the projected parent's state sees the rename of the initial mode. The committed unsplit passes the saved null into renameChild through captureRow, so the same policy can choose a different extent after the drop.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback treats stored null as absent
- confidence: sure

## Canceling a resize leaves a newly created container config in place
- where: src/drag-log.ts:82 (logConfig)
- scenario: A custom strategy starts with `config: undefined` and its resize affordance initializes the config to `{ tracks: [...] }` with updateContainerConfig. ContainerHost notices the write, but logConfig skips it because the old config is absent. Escape leaves the new track sizes installed instead of restoring the previous config.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: config log only records record-to-record changes
- confidence: sure

## Canceling a drag overwrites an intervening placement write once the drag writes again
- where: src/drag-log.ts:104 (mergeDragLog)
- scenario: A seam changes a fixed pane from 100px to 120px, the host sets it to 140px between pointer events, and the next drag update writes 150px. Each dispatch captures its actual starting value, but the merged log keeps 100px. Escape sees 150px and restores 100px, losing the host's 140px setting. The same first-baseline behavior affects config and workspace size logs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merging updates ignores discontinuities in the value written
- confidence: sure

## Canceling a controlled resize can undo a placement the owner changed independently
- where: src/drag-log.ts:150 (undoDrag)
- scenario: A controlled panel starts at 100px. Its onPlacementChange handler applies a 120px drag proposal, then the owner independently renders it at 160px before Escape. The handedOff flag bypasses the comparison with 120px, so cancellation sends a 100px proposal that can overwrite 160px. The same independent change survives cancellation for an uncontrolled panel.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: a controlled proposal bypasses the last-write ownership check
- confidence: sure

## Canceling a drag misses strategy state written directly by its affordance handler
- where: src/drag-log.ts:87 (logState)
- scenario: A custom dispatchAffordance handler uses the supplied Store to write the container's resize ratios with setContainerState and returns no placement proposals. The dispatch path logs direct config changes but calls logState only for reduce results, so Escape leaves those ratios in place despite the drag ending as canceled.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: state logging is wired only to reducer writes
- confidence: sure

## A published departure can borrow its floating strategy from newer truth
- where: src/drop-departure.ts:104 (projectPromotion)
- scenario: A throttled store still publishes a floating parent with a floated auto-unsplit group and its size record. The host changes the parent's strategy to strip before publication catches up. A departure projection over the published view finds the old slot and size record, but recordedFloatSize resolves the group through store.truth and sees a non-floating parent. The projected survivor loses the inherited floating extent while the published tree still shows that slot.
- evidence: read
- severity: medium
- fix: src/tear/wrap.ts, src/tear/hosts.ts
- size: function
- cause: floating context lookup reads truth inside a view-scoped projection
- confidence: sure

## An SVG frame reports the HTML ancestor's scale instead of its viewBox scale
- where: src/element-frame.ts:102 (elementFrame)
- scenario: A 200-by-100 SVG with a 100-by-50 viewBox sits inside an unscaled HTML wrapper. The frame uses the SVG screen matrix and converts a 20-screen-pixel delta to 10 layout pixels, but its public scale reports 1 on both axes. Its documented screen-pixels-per-layout-pixel scale should agree with the conversion at 2.
- evidence: read
- severity: low
- fix:
- size: line
- cause: SVG scale is measured through an HTML ancestor
- confidence: sure

## Collapse projection hides collapsed siblings from a strategy's rename hook
- where: src/collapse.ts:260 (replacementRename)
- scenario: A custom row has an empty collapsed tray beside an auto-unsplit group. Its renameChild hook uses the supplied LayoutItems to preserve a slot assignment based on which siblings are collapsed. During departure projection the hook sees the tray without its collapse extent, while the committed unsplit supplies the full row from captureRow. The projected options or state can therefore differ from what the collapse policy sees after the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected rename only resolves collapse for the outgoing group
- confidence: sure

## A frame's client edge and content origin disagree at fractional borders
- where: src/element-frame.ts:86 (clientBox)
- scenario: A drop target has a border whose computed used width is fractional, for example a 1.5 CSS pixel border at device pixel ratio 2. The client rectangle uses the integer clientLeft and clientTop, but toLayout uses clientInsets, which keeps the fraction. The clip edge can fall on a different screen coordinate from the matching content edge at layout coordinate zero, with an ancestor scale multiplying the discrepancy.
- evidence: read
- severity: low
- fix:
- size: function
- cause: client bounds and coordinate conversion use different insets
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts

<!-- done: 9 findings, files read: 8 -->
