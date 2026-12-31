## Supplying the measured row viewport discards the host's pane measurements
- where: src/split/fit.ts:552 (flattenShortfall)
- scenario: An x strip uses `overflowMode: 'unplaced'` and measures a content-sized sibling at 180px. The target and its new neighbor each need 80px. The caller passes the 300px viewport as `strict.rowSize` and omits optional `naturalSizes`. The before and after checks discard the mounted 180px measurement and can approve the split as if all three fit, though the host withholds a pane when it lays out the measured row. Omitting `rowSize` still lets the full-row placement check use that same mounted measurement.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: explicit viewport disables mounted measurement fallback
- confidence: sure

## Strict split can judge a view that admits the target but leaves it unplaced
- where: src/split/fit.ts:157 (judgingView)
- scenario: Two mounted views admit the same target. The preferred narrow strip with `overflowMode: 'unplaced'` leaves it out behind an earlier sibling, while the wider view draws it. A strict perpendicular split replaces the target with a group that the wider view's `includeChild` excludes. The preferred view wins on admission alone, records `targetDrawn: false`, and skips the replacement check. The operation commits even though the view that actually drew the target cannot draw its replacement.
- evidence: read
- severity: medium
- size: function
- cause: host admission is mistaken for placement
- confidence: sure

## A strict split inside a pager charges the page bar against the pane slot a second time
- where: src/split/fit.ts:596 (flattenShortfall)
- scenario: A headless store registers an assigned pager over a vertical strip with a 40px page bar. The caller knows its target's body slot is 180px high and requests a strict y split with 80px floors and no rowSize. The target and the new pane both belong to page zero. The registered-strategy fallback treats the 180px slot as a pager viewport, leaving 140px for the pair, and refuses even though their 160px floor fits the body slot.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: pane slot passed through outer layout insets
- confidence: sure

## Registering the strip under another name changes the strict slot budget when a viewport exists
- where: src/split/fit.ts:594 (flattenShortfall)
- scenario: A 360px filled x row has three 120px panes. Split one with two 80px floors, passing its 120px slot and omitting rowSize. The built-in strip refuses because 160px cannot fit the slot. A registered strip defined as `{ ...stripStrategy, name: 'lanes' }` draws the identical row but accepts once a viewport is mounted, since that path checks only the settled 360px row, whose four 90px panes satisfy the split's floors.
- evidence: read
- severity: medium
- size: function
- cause: registered full-row check replaces the slot check
- confidence: sure

## Split mode uses the axis from a view that filters out the target
- where: src/split/mode.ts:34 (resolveMode)
- scenario: Two hosts draw the same parent with separate registries. The default host draws a vertical strip and filters out the target. The other admits the target and draws a horizontal strip through a wrapper with its own inner options. An x split on the target chooses wrap from the default host's y axis, and a caller supplying only newIds gets a missing groupId error even though the target is in a matching x strip. Conversely a y split can flatten into siblings despite the target being drawn in an x row.
- evidence: read
- severity: medium
- size: function
- cause: default-view axis combined with view-independent tiling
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
