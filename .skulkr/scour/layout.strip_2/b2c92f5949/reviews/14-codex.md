## Coincident sticky seams merge when they reach the frozen edge
- where: src/layout/strip/handles.ts:187 (stickTo)
- scenario: In a horizontal scrolling strip with zero gap, put a 60px sticky pane, a 0px sticky pane, then a wide scrolling pane. The first two resize seams share the logical x=60 boundary and layout assigns them separate slices. After scrolling far enough, both slices receive the same sticky x inset and occupy the same hit area. Each slice should keep its offset from its pane when frozen so both seams remain independently operable.
- evidence: read
- severity: medium
- size: line
- cause: sticky inset discards the seam slice offset
- confidence: sure

## A preferred-width hint can evict panes even when a share overrides it
- where: src/layout/strip/placed.ts:50 (placedOf)
- scenario: In a 200px row using overflowMode 'unplaced', give two panes a width share of 0.5 each and give the first a preferred width of 300px. Admission treats the first as 300px, marks it oversized, and withholds the second. The resolver treats the first as shared and the row has room for both at 100px each.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: admission charges a preferred extent that sizing ignores
- confidence: sure

## Headless focus selection includes panes that always render at zero width
- where: src/layout/strip/strategy.ts:60 (shownChildren)
- scenario: Use a headless horizontal strip with fill false, defaultItemSize 0, and a child with no sizing hints or placement size. The viewport-free visibility query accepts it as a focus successor because its unstated request is treated as infinity. The row resolver gives it 0px at every viewport size, so it should be excluded just as it is by the viewport-aware query.
- evidence: read
- severity: medium
- size: function
- cause: viewport-free visibility ignores the row's default sizing requests
- confidence: sure

## Unplaced mode admits panes whose rendered boxes cross the leading edge
- where: src/layout/strip/placed.ts:51 (placedOf)
- scenario: Use overflowMode 'unplaced' in a 200px horizontal strip with a -40px gap and fixed widths of 20px and 200px. The scalar used budget reaches just 180px, so both panes are admitted. The second pane actually starts at -20px, and layout reports leading overflow. It should go to unplaced because its box crosses the container edge. Negative strip gaps are exercised in src/layout/strip.overflow-mode.test.ts.
- evidence: read
- severity: low
- size: function
- cause: admission tests the final extent without checking the leading edge
- confidence: sure

## Cross alignment uses an unrotated aspect for slot-sized rotated panes
- where: src/layout/strip/shape.ts:60 (crossOf)
- scenario: Give a pane a fixed strip width of 100px, hints of aspect 2 and turn 90, and no preferred or measured box. In a horizontal strip with crossAlign 'center' and 300px of cross space, the pane gets a 50px cross extent and its quarter-turn draws a 50×100px box. To honor the declared 2:1 shape, the turned 100px-wide footprint should use 200px of cross space and draw a 200×100px box.
- evidence: read
- severity: medium
- size: function
- cause: aspect fallback ignores the declared rotation
- confidence: sure

## A resize seam can remove the only keyboard affordance for a hidden pane
- where: src/layout/strip/handles.ts:87 (revealHandles)
- scenario: After hiding a pane in a neighbor strip with overshoot 'hide', shrink the strip until its padded interior is 4px wide. With two remaining panes that each render at 2px, their centered 4px seam covers the interior. The function returns no reveal affordance for the hidden pane, so even keyboard activation through the handle is lost. The binding already supports a keyboard-only reveal when a reveal rect is fully covered by a frozen band.
- evidence: read
- severity: low
- size: function
- cause: absence of free pointer geometry suppresses the reveal action
- confidence: sure

## Files read

src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 6 findings, files read: 8 -->
