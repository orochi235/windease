## Importing the core reads browser storage
- where: src/trace.ts:139 (readInitialConfig)
- scenario: Import the core in a browser without WINDEASE_TRACE configured → module initialization consults the browser window and reads localStorage. The core's module initialization should have no DOM dependency or browser-storage read, with browser trace configuration handled by an adapter.
- evidence: read
- severity: low
- fix: src/trace-dom.ts
- size: function
- cause: browser trace initialization in core
- confidence: sure

## A headless strip rejects drops into panes it draws below the focus threshold
- where: src/showing.ts:328 (askHost)
- scenario: A headless drag host supplies bounds for a visible nested drop target whose strip slot is fixed at 0.5px wide, without attaching a ContainerHost or noting a viewport → the strip omits it from its focus-sized shownChildren result and askHost calls it unplaced. The viewport path classifies the same drawn slot as small, which DROPPABLE allows. The half-pixel placement is exercised in src/focus/successor.test.ts.
- evidence: read
- severity: medium
- size: function
- cause: focus eligibility used as placement
- confidence: sure

## A drag can make a headless zoomed row report a withheld pane as open
- where: src/showing.ts:270 (askHost)
- scenario: A strip is zoomed to its main pane while a drag expands an empty sibling's collapse extent from 0 to 32px. Without a viewport, strip.shownChildren reports only the zoomed pane, but askHost upgrades the excluded sibling from unplaced to open. The zoom still withholds the sibling, as the measured path correctly reports.
- evidence: read
- severity: medium
- size: function
- cause: drag override precedes placement eligibility
- confidence: sure

## Drop visibility applies one host's strategy to every view of a container
- where: src/showing.ts:116 (askHost)
- scenario: Attach two hosts to the same container with different registries for its strategy ID. The latest host uses a stack that withholds a child and the earlier host uses a strip that draws it. DragEngine supplies the latest host's resolved strategy as projection.strategy, so both host viewports are queried as stacks and the drawn child is rejected as a drop target. The same container queried without the override considers the strip's answer.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/branch.ts
- size: function
- cause: shared strategy override across host views
- confidence: sure

## Flow visibility skips the host's child filter
- where: src/showing.ts:118 (askHost)
- scenario: A flow container's host excludes an otherwise visible child with includeChild. askHost immediately returns its lifecycle answer unknown, which both ENTERABLE and DROPPABLE accept. Focus and drop branch checks should reject the filtered child just as they do under a placed layout.
- evidence: read
- severity: medium
- size: function
- cause: flow early return bypasses filtering
- confidence: sure

## Grid and strip visibility scan the entire eligible list for each placed child
- where: src/showing.ts:290 (askHost)
- scenario: Drag across a grid with many visible children and a host viewport → the fresh showing query asks the strategy for an eligible ID array and then uses includes once per pane. The membership checks alone take quadratic time even when every child is eligible. The headless loop repeats the same scan at line 321.
- evidence: read
- severity: medium
- size: function
- cause: repeated linear membership lookup
- confidence: sure

## Splitting a turned pane loses its cross-axis cap when a shared slot grows
- where: src/split-fit.ts:98 (replacementSizingHints)
- scenario: In a centered horizontal strip, turn a 120×60 pane by 90° and give it a share that yields a 150px slot. Wrap it with a vertical split while the parent viewport is known. The wrapper's aspect is set to 150/120, so it matches the current 120px height. On widening the row until that share is 300px, the wrapper grows to 240px tall if the viewport allows it. The original turned slot would still be capped at its 120px footprint.
- evidence: read
- severity: medium
- fix: src/layout/strip/shape.ts
- size: design
- cause: one sampled aspect replaces the intrinsic cross-axis cap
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
