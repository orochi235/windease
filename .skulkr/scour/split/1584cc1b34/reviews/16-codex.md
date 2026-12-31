## A strict wrap can accept panes that cannot fit the replacement's rendered slot
- where: src/split/fit.ts:253 (assertReplacementDrawn)
- scenario: A hosted parent uses a custom strategy that gives a panel 300px of width and a group 120px. Split that panel horizontally with two 100px minimum widths and pass its measured 300px width as strict.size. The parent still places the new group, so the check passes, and the inner strip is tested at 300px. The committed strip actually has 120px and cannot fit both floors. The parent's strategy reads the replacement's kind, so this requires neither a collapse policy nor a lost placement.
- evidence: read
- severity: medium
- size: function
- cause: replacement geometry is discarded after checking placement presence
- confidence: sure

## A strict root split can commit when its mounted host cannot draw the installed strategy
- where: src/split/fit.ts:104 (customLayout)
- scenario: A headless ContainerHost draws a grid root using a registry containing only grid. Call a strict x split on that root with ample space. The registry has no strip entry after reconfiguration, but admission falls back to the built-in strip and passes. The same host now returns empty placements for the root and every pane disappears.
- evidence: read
- severity: medium
- size: function
- cause: unresolved mounted strategy treated as an available built-in
- confidence: sure

## Slot-only strict flattening checks the rendered pane count but skips rendered floors
- where: src/split/fit.ts:422 (flattenShortfall)
- scenario: A mounted horizontal custom row delegates to strip and returns a 50px-wide rect for the new pane. Split a target whose current slot is 300px with a 100px floor per pane, passing the measured slot and omitting the optional rowSize. The synthetic strip fits the two floors in the slot and the actual layout returns both IDs, so the split commits even though the measured host's next layout draws the new pane below its floor.
- evidence: read
- severity: medium
- size: function
- cause: actual rectangles are reduced to presence checks when rowSize is omitted
- confidence: sure

## Decorating strip layout can make strict splitting reject a valid collapsed pane
- where: src/split/fit.ts:114 (customShortfall)
- scenario: Register a strip strategy that delegates its layout to stripStrategy.layout and adds a decorative channel. Wrap a visible empty container with a 100px width hint and a collapse policy holding it at 24px, alongside a new pane, with ample strict.size and no explicit strict.minSize. The decorated strip honors collapse and draws 24px, but strict admission compares its rect to the original 100px floor. The built-in path uses stripFloor and accepts the same geometry.
- evidence: read
- severity: low
- size: function
- cause: default placement floors ignore collapse overrides in the registered layout path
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

<!-- done: 4 findings, files read: 8 -->
