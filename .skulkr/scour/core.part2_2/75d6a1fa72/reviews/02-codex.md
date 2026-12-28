## Showing keeps stale child-filter answers after the host redraws
- where: src/showing.ts:418 (childrenShowing)
- scenario: Build a ContainerHost with a stable includeChild callback that reads a host-owned filter and query showing. Change that filter, then call setPointer with a point and reset it to null before the next query, which invalidates the drawing but restores the original memo inputs. The new layout observes the filter while showing keeps the old result, so newly filtered targets can still take drops and newly admitted targets can still be refused.
- evidence: read
- severity: medium
- size: function
- cause: filter results missing from memo key
- confidence: sure

## Drop visibility uses one host's strategy for all views of a container
- where: src/showing.ts:116 (askHost)
- scenario: Two ContainerHosts render the same strategy ID using different registries. The older host draws a pane that the newer host's strategy omits. Drop visibility supplies the newer drawing strategy through dropBranchVisible, and askHost runs it against both hosts' inputs, so the pane drawn by the older host is refused. An unprojected showing query evaluates each host's strategy and finds the pane.
- evidence: read
- severity: medium
- size: function
- cause: projection strategy overrides each host's own strategy
- confidence: sure

## Visibility matches placed panes to a list with quadratic work during drag
- where: src/showing.ts:291 (askHost)
- scenario: Hover over a drop target in a wide strip or grid whose shownChildren returns all drawn IDs, with a collapse policy installed. The policy disables memoization and the drop branch check scans the full shown ID array once per placed child on every sample. All-open rows take quadratic equality checks where building a set once would make membership linear in the number of children.
- evidence: read
- severity: medium
- size: function
- cause: repeated linear membership scans
- confidence: sure

## Config comparison drops updates to the start index of a global regular expression
- where: src/same-config.ts:59 (sameConfig)
- scenario: A custom strategy reads an option containing a global or sticky RegExp and starts matching at its standard lastIndex. Updating config with an otherwise identical expression positioned at the next match is treated as a no-op, so the store keeps the previous expression and match position. The config sampler also resets lastIndex when copying the expression.
- evidence: read
- severity: low
- size: function
- cause: regular expression state omitted from comparison and copy
- confidence: sure

## A flowed page can draw a full-sized pane that showing calls too small
- where: src/showing.ts:277 (askHost)
- scenario: Wrap an inner strategy in a flowed pager. The inner strategy reports all candidate IDs from shownChildren and uses the hidden-child input to draw a visible pane in a vacated slot. The pager's real layout supplies the hidden child for the current page, so the pane has a usable rect. The second pager call through shownChildren lays out that page again without the hidden child, drops the pane's ID, and causes showing to classify the usable rect as small, excluding it from focus navigation.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts, src/layout-types.ts
- size: design
- cause: second visibility query loses hidden layout inputs
- confidence: sure

## A grid split can silently ignore its explicit column count
- where: src/split-types.ts:74 (SplitInput)
- scenario: Split a pane into four cells with direction 'grid', cols: 2, and a reusable config bag containing cols: 4. The call typechecks and creates four columns because gridConfig spreads the config over the dedicated cols field. The input promises to pass cols through, yet accepts a second setting that silently overrides it.
- evidence: read
- severity: low
- fix: src/split/config.ts
- size: design
- cause: duplicated column-count inputs with silent precedence
- confidence: sure

## Re-enabling tracing can suppress the current drag decision
- where: src/trace.ts:117 (traceChanges)
- scenario: Enable dnd tracing and move over two overlapping drop targets until the engine logs which target painted over the other. Disable and re-enable tracing between pointer samples, then move within the same overlap. The tracer still remembers the message from before tracing was disabled and suppresses the first sample after re-enabling, despite the runtime toggle promising to show the current answer.
- evidence: read
- severity: low
- size: function
- cause: deduplication survives an unobserved disabled interval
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

<!-- done: 7 findings, files read: 13 -->
