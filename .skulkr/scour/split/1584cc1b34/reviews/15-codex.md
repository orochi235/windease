## Strict reconfiguration succeeds when the mounted registry cannot render the new strategy
- where: src/split/fit.ts:103 (customLayout)
- scenario: Mount a strip root with a ContainerHost registry containing only strip, then call a strict grid split on that root with ample room. After setStrategy changes the root to grid, focusLayoutInputs correctly resolves no strategy. customLayout returns undefined, so assertSplitFits runs the built-in grid and commits. The existing host cannot draw any of the new panes. Strict admission should refuse when the renderer has no strategy for the finished container.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: missing renderer treated as a built-in renderer
- confidence: sure

## Strict wrap checks that the replacement has a rect but ignores how much room it gets
- where: src/split/fit.ts:254 (assertReplacementDrawn)
- scenario: Mount a parent with a registered layout that gives panels a 300×200 rect and groups a 300×100 rect, and register the ordinary strip for its children. Wrap a drawn panel in a y split with strict.size 300×200 and minSize 100×75. The replacement still has a rect, so the holder check passes, and the inner check passes at the old 200px height. The rendered group has only 100px for two 75px floors. The strict operation should refuse using the replacement's actual slot. This uses a visible replacement and a layout strategy that sizes groups directly.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: admission discards the replacement rect
- confidence: sure

## A strict split rejects a legitimately collapsed pane when the registry supplies an equivalent strip
- where: src/split/fit.ts:114 (customShortfall)
- scenario: Reconfigure a 150px-wide root with a retained empty container whose expanded minimum is 100px and whose collapse policy holds it at 24px. Give the new pane a strict 120px floor. The ordinary x strip fits both, as covered by the retained-held-pane test in src/split.strict.test.ts. Register a strip that delegates layout unchanged and customizes an unrelated hook. It returns the same 24px and 126px placements, but strict admission now compares the held rect against the expanded 100px floor and throws NoSpaceError.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: custom admission drops the floor exemption for held strip placements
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

<!-- done: 3 findings, files read: 8 -->
