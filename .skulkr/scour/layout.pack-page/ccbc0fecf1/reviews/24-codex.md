## Multiple unshared panes can each receive less than the documented mean share
- where: src/layout/resize.ts:142 (withAverageFloor)
- scenario: In a 1000px filled strip, one pane has share 0.4 and two new panes have no share. The 0.6 remainder exceeds one mean share, so the function leaves it alone and the new panes receive 300px each. The documented rule compares what the free panes collectively need (0.8) and gives each a mean share before normalizing, which would make all three equal.
- evidence: read
- severity: medium
- size: line
- cause: remainder compared to one pane's mean instead of the free panes' combined mean
- confidence: sure

## Flowed pagination skips a fitting first page between rejected probes
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Use pageStrategy(justifiedStrategy) in flowed mode with a 900×310 body and justifyLast enabled. Supply three square images followed by an image awaiting its size. One square needs 900px of height, two need 450px, and three fit at 300px. The four-item prefix fails because the fourth image is unsized. The probes try 1, 2 and 4 and give the first square an unrenderable singleton page even though the first three fit together.
- evidence: read
- severity: medium
- size: function
- cause: exponential search skips potentially fitting lengths before the first success
- confidence: sure

## Pager cell hit-testing and committed grid layout use different displacement policies
- where: src/layout/page.ts:100 (innerOptions)
- scenario: Configure an assigned pager with an inner compact-up grid and set drop.cell to 'displace' on the pager. cellAt forwards the policy and can return a prioritized cell on an occupied slot. The grid later resolves the committed cells with the nested options alone, so it ignores the displacing priority and can shift the arriving pane below the incumbent instead of taking the tested slot.
- evidence: read
- severity: medium
- size: function
- cause: outer drop configuration forwarded only by cellAt
- confidence: sure

## An unplaceable leading item makes the pager scan the entire remaining list
- where: src/layout/page.ts:246 (flowedPageLength)
- scenario: Mount a large flowed shelf of content-measured cards before their measurements arrive, or use cards wider than the current viewport with rotation off. A prefix led by an unplaceable card always fails for shelf. For each singleton page the exponential loop nevertheless probes all the way through the remaining suffix. The last probe alone visits and copies the full suffix for each card, making a layout quadratic in the number of cards.
- evidence: read
- severity: medium
- size: design
- cause: unconditional search for a later fitting prefix even for prefix-monotone strategies
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/placement-of.ts
src/layout/placement-proposal.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts

<!-- done: 4 findings, files read: 11 -->
