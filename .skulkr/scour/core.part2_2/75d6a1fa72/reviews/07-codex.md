## A split preview can sever an option reference shared with a Map key
- where: src/same-config.ts:73 (snapshotConfig)
- scenario: A custom split strategy receives `{ key, settings, widths: new Map([[key, 120]]) }`, where `key.settings === settings`. The preview retains the Map key but copies the top-level settings object, so a strategy checking `key.settings === settings` takes a different branch in preview than with the original config.
- evidence: read
- severity: low
- size: function
- cause: preserved collection keys keep their original descendants while other paths copy them
- confidence: sure

## A split preview adds inherited properties to a null-prototype option dictionary
- where: src/same-config.ts:90 (snapshotConfig)
- scenario: A custom strategy looks up an item ID in a null-prototype widths dictionary. An unset ID such as `constructor` resolves to undefined with the original config and to the inherited Object constructor in the preview sample, so a defaulting lookup can produce a different placement.
- evidence: read
- severity: low
- size: line
- cause: plain record copies always have Object.prototype
- confidence: sure

## Checking a drop branch relays out an unmeasured row once per collapsed pane
- where: src/showing.ts:431 (askHost)
- scenario: A headless drag target is inside an unmeasured strip with a collapse policy holding many sibling panes at its edge. The drag engine checks the target branch during pointer movement. Each held child omitted by the initial strip query maps the entire row and runs another visibility query, so a row with n held panes costs at least quadratic time.
- evidence: read
- severity: medium
- size: function
- cause: per-pane full-row probes in the viewport-free visibility query
- confidence: sure

## Reconciliation drops a change from shared to independent option objects
- where: src/same-config.ts:142 (configComparator)
- scenario: A custom strategy uses an option containing two references to the same column definition to select a shared sizing mode. The caller updates that option to contain two independent definitions with the same fields. The comparator declares the update equal and the store retains the shared sizing mode. A strategy can observe the distinction by comparing its two supplied references without mutating either.
- evidence: read
- severity: low
- size: function
- cause: pair tracking breaks cycles without comparing reference topology
- confidence: sure

## Visibility memo reuses nested limits from a different strategy registry
- where: src/showing.ts:507 (layoutAnswerInputs)
- scenario: Query the same headless parent with two supplied registries that resolve its own strategy to the same object and resolve a nested group's strategy to implementations with different minimum widths. A root strategy whose visibility depends on those widths can get identical cached answers across the two calls, despite receiving different child limits when laid out.
- evidence: read
- severity: medium
- size: line
- cause: memo includes the resolved root strategy but omits the registry used to build its items
- confidence: sure

## Visibility can omit a resize lock that the supplied drawing strategy would inherit
- where: src/showing.ts:228 (askHost)
- scenario: The drag engine supplies a headless custom row strategy through its strategy lookup, with no registered or recorded renderer for the parent. A group in the row contains a resize-locked strip descendant. Actual layout with that row strategy propagates the descendant's resize lock to the group's layout item. The visibility replay builds its items without the supplied row strategy, so a strategy that places locked panes differently can give hit-testing a different answer.
- evidence: read
- severity: low
- size: function
- cause: row construction resolves a strategy independently of the strategy used to replay the layout
- confidence: sure

## Strict split fit ignores overflow reported on the leading edges
- where: src/split-fit.ts:171 (placementShortfall)
- scenario: A registered split renderer places each pane's slot inside the split box but reports `overflow: { w: 0, h: 0, left: 24 }` because its placed content extends left of those slots. Strict split accepts even though the renderer reports content outside the slot, whereas the same spill reported on the right is refused.
- evidence: read
- severity: low
- size: line
- cause: overflow accounting reads only the right and bottom fields
- confidence: sure

## Wrapping an unmeasured turned container ignores its child-derived main-axis floor
- where: src/split-fit.ts:100 (replacementSizingHints)
- scenario: Before the first draw, split a centered strip child vertically. The child is itself a strip with an explicit upright turn, a 100×100 preferred box, and a nested pane whose width floor makes the child at least 180px wide. The parent would draw the original at 180×100. The wrapper inherits the 180px width requirement through its children but is assigned a square aspect, so it draws at 180×180 with enough room. The unmeasured path misses the same floor the actual layout uses.
- evidence: read
- severity: medium
- size: line
- cause: fallback slot shape accounts for derived caps but reads the floor only from authored hints
- confidence: sure

## A drag-open pane can be enterable with a zero-height drawn slot
- where: src/showing.ts:376 (askHost)
- scenario: A horizontal strip uses 16px padding and is temporarily 32px high during a resize. A collapse policy expands one rail along the main axis from zero to 32px for an accepted drag. The strip still marks its 32×0 placement collapsed, and the visibility replay upgrades it to open before checking usable dimensions. Focus queries can enter a pane with no rendered area.
- evidence: read
- severity: low
- size: line
- cause: drag expansion overrides the collapsed answer before the placement size check
- confidence: sure

## Files read

src/response-limit.ts
src/run-strategy.ts
src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts
<!-- done: 9 findings, files read: 7 -->
