## Drop visibility runs the same strategy for hosts that draw different layouts
- where: src/showing.ts:359 (hostAnswers)
- scenario: Attach two strip hosts to one parent, with one registry mapping the parent's strategy ID to a strip and the newer one mapping it to a stack that shows only its active child. The older view draws the inactive child. The drop branch supplies the newer host's strategy to firstRefused, and askHost uses that override for both hosts, so a drop onto the inactive child's visible branch is refused even though ordinary childrenShowing reports it as open.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/branch.ts, src/showing.ts
- size: function
- cause: one strategy override shared across independent renderers
- confidence: sure

## A host filter change leaves the drop branch using cached visibility
- where: src/showing.ts:418 (childrenShowing)
- scenario: Give a ContainerHost an includeChild callback that reads a host-owned selection. Query drop visibility while the host pointer is absent, change the selection without a store write, then move the host pointer in and out with setPointer. The invalidated host now draws the admitted pane, but on pointer exit all memo inputs match the original query. The cached showing answers still call the pane filtered and reject a drop onto its visible branch.
- evidence: read
- severity: medium
- fix: src/showing.ts, src/container-host/state.ts, src/focus/strategy-visibility.ts
- size: function
- cause: memo tracks filter identity but omits its current admissions
- confidence: sure

## Visibility membership checks scan the shown list for every pane on the drag hot path
- where: src/showing.ts:291 (askHost)
- scenario: Hover drop targets within a filled strip with hundreds of visible panes. The strategy returns an array of all of their IDs, and askHost scans that array once per placed pane. A configured collapse policy disables the memo, so ordinary pointer moves can repeatedly pay quadratic membership costs even when the strategy's canAccept is linear. The no-viewport eligible-list loop also scans once per item.
- evidence: read
- severity: medium
- size: function
- cause: array membership in the per-pane loop
- confidence: sure

## Wrapping a content-sized pane drops its known extent when the split is non-strict
- where: src/split-fit.ts:59 (replacementSizingHints)
- scenario: In a horizontal strip with fill disabled, give a pane sizing.w = 'content' and no preferredSize, then report its 180px content width to the parent host. Split the pane vertically without strict. The wrapper inherits sizing.w, but its new ID has no measurement, and replacementSizingHints reads measurements only from strict.naturalSizes. The parent lays out the wrapper at its unsized fallback instead of keeping the incumbent's 180px slot. A headless host sees the wrong size until it supplies a fresh measurement for the wrapper.
- evidence: read
- severity: medium
- fix: src/split-fit.ts, src/store/replace-slot.ts
- size: function
- cause: wrapper sizing ignores the current host measurement outside strict mode
- confidence: sure

## Visibility memo survives a change in lock suspension
- where: src/showing.ts:401 (childrenShowing)
- scenario: Use a custom row strategy that leaves a resize-locked item out, and place a locked leaf inside one of its nested strip panes. Prime the visibility memo with locks enforced, then inspect the host layout and branch visibility inside withLocksSuspended. The host recalculates its layout and the adapter stops synthesizing the nested resize lock. The visibility memo still reports the pane unplaced because entering lock suspension does not change its keys.
- evidence: read
- severity: low
- size: line
- cause: lock suspension missing from memo inputs
- confidence: sure

## Re-enabling traces can suppress the first matching drag diagnostic
- where: src/trace.ts:113 (traceChanges)
- scenario: With dnd tracing enabled, move across overlapping targets so the engine logs a paint-order tie. Leave the pointer still, call configureTrace(null), then re-enable dnd tracing and move again within the same overlap. The tracer has seen no calls while disabled, so it still remembers the old message and suppresses the first diagnostic after re-enabling.
- evidence: read
- severity: low
- size: function
- cause: deduplication state survives configuration changes between samples
- confidence: sure

## Files read

src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts
src/store.bench.ts
src/strategy-getter.ts
src/strategy-state.ts
src/tear.ts
src/trace.ts
src/turn-dom.ts

<!-- done: 6 findings, files read: 13 -->
