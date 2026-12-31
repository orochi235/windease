## Strict wrap can commit panes below their floors when the wrapper gets a smaller slot
- where: src/split/fit.ts:242 (assertReplacementDrawn)
- scenario: A hosted custom parent lays out panels at 300px wide and groups at 100px wide. Split a 300px panel vertically with a 150px minimum width and pass its current 300px extent. The replacement group is still drawn, so strict admission accepts its children based on the old 300px width. The next layout gives them only 100px. Strict admission should reject the split.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: replacement geometry checked only for presence
- confidence: sure

## A strict flatten without rowSize can accept panes the mounted strategy draws below their floors
- where: src/split/fit.ts:423 (flattenShortfall)
- scenario: A hosted custom horizontal row places every pane but gives a three-pane row only 50px per child. Split one of two 150px panes with a 70px minimum width and omit the optional rowSize. The synthetic strip fits two 70px panes into the original 150px slot, and the mounted strategy's result is only checked for presence. The split commits even though both split panes are drawn 50px wide.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: measured row geometry discarded on the original-slot path
- confidence: sure

## Strict root reconfiguration succeeds when the mounted host cannot lay out the new strategy
- where: src/split/fit.ts:104 (customLayout)
- scenario: A root is mounted in a ContainerHost whose registry contains its current grid strategy. Call store.split on the root with direction 'x' and strict dimensions that fit. The strict check falls back to the built-in strip when the host has no strip registration. The split commits, and the mounted host returns no placements for any of the root's children. Strict admission should reject a result the mounted host cannot draw.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: absent renderer strategy treated as a built-in match
- confidence: sure

## A strict split can reject against a nested cap calculated from stale host measurements
- where: src/split/limits.ts:63 (assertCapsAllow)
- scenario: A pane contains a content-sized child and has a custom strategy whose limits hook caps the pane at the child's measured width. The nested host still reports 80px, and the caller supplies a fresh 180px measurement in strict.naturalSizes. An x split wrapping the pane with a 120px floor and ample room throws no-space against the 80px cap. The cap check should use the 180px measurement that the strict placement check uses for the same child.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: cap projection bypasses the strict natural-size reader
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
