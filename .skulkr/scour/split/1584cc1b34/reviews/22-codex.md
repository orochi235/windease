## A headless strict flatten ignores the registered row layout
- where: src/split/fit.ts:491 (flattenShortfall)
- scenario: Register a strip-derived strategy through StoreOptions.strategies that caps each drawn pane at 15px, then split a pane along the row axis before attaching a host or recording a headless layout. Supply a 100px slot and a 20px minimum width. The built-in strip simulation fits both panes and the split commits, even though the registered strategy would draw both below their floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the slot-budget simulation always uses the built-in strip and the registered strategy runs only with a full-row viewport
- confidence: sure

## A two-axis split drops supplied measurements when sizing its columns
- where: src/split/fit.ts:156 (columnsPlacementShortfall)
- scenario: Wrap a container pane in a 2×2 split with a 240px-wide slot and a 20px minimum per pane. The original pane uses a registered limits hook that derives its minimum width from a content-sized grandchild. Supply a 180px measurement for that grandchild in strict.naturalSizes with no mounted measurement. The outer row derives the column floors without that map and gives the columns 120px each. The inner check reads the map and rejects the first column at 120px, although using the same measurement for outer allocation lets the columns take 180px and 60px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the column layoutItem call omits the strict measurement projection used for the panes inside it
- confidence: sure

## A strict wrap can validate against a larger slot than its holder assigns
- where: src/split/fit.ts:293 (assertReplacementDrawn)
- scenario: Use a mounted custom row strategy that gives panels their normal width but caps the width of items with kind 'group' at 80px. Wrap a 200px panel in a vertical split with a 120px minimum width and pass its measured 200px slot. The holder draws the new wrapper at 80px, so the presence check succeeds. The panes are then checked at the old 200px width and the split commits, although both panes draw below their minimum in the new slot. The wrapper is open and contains visible panes throughout the finished layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement validation checks placement presence and discards the actual dimensions
- confidence: sure

## A non-strict wrap commits after a departure hook moves its target elsewhere
- where: src/split/apply.ts:129 (applyWrap)
- scenario: Register a parent strategy whose depart hook calls moveNode on the departing pane to move it into a separate container. Split that pane across the parent's axis without strict. The hook can move the pane after it enters the new wrapper, and split still commits the wrapper and its new pane without the original target. The same hook sequence is exercised in src/split.strict.test.ts with strict enabled, where the fit check rolls it back. The wrapper's required membership should be checked independently of strict sizing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrap topology is only verified on the optional strict-fit path
- confidence: sure

## Strict admission falls back to a renderer missing from the enclosing host's registry
- where: src/split/fit.ts:96 (resolveSplitLayout)
- scenario: Draw a stack with a ContainerHost whose registry includes stack but omits strip, and use the same registry for nested hosts. Strict-split an active tab into a new x strip. The holder can draw the wrapper as a tab, and admission falls back to the built-in strip for the wrapper. A nested ContainerHost using that registry resolves no strategy for the new strip, so the panes go undrawn. Admission should refuse this the way it does when the host of a reconfigured root lacks its new strategy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the enclosing drawing registry is passed as a fallback-capable supplied registry
- confidence: sure

## Files read

src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts
src/split/row.ts

<!-- done: 5 findings, files read: 8 -->
