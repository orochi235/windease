## Config comparison ignores changes to shared references between options
- where: src/same-config.ts:157 (configComparator)
- scenario: A custom strategy accepts two option objects and uses reference equality to select a shared sizing mode. Change its config from two distinct `{ w: 100 }` objects to one object supplied in both fields. The comparator accepts both field comparisons independently, so updateContainerConfig keeps the prior distinct objects and the strategy never enters shared mode.
- evidence: read
- severity: low
- fix: src/reconcile.ts
- size: design
- cause: pair tracking detects recursion without enforcing alias correspondence
- confidence: sure

## Wrapping a turned pane can expand its slot beside a fixed-width sibling
- where: src/split-fit.ts:114 (replacementSizingHints)
- scenario: In a 500px horizontal strip with no gap, put a 100px fixed sibling beside a pane with preferredSize { w: 120, h: 60 } and turn: 90. The turned pane reserves 60px even in this mixed row. Split it vertically. The replacement carries a plain 60px preferred width, which the mixed row ignores, and takes the roughly 400px left over. The split should keep the 60px main-axis slot.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts, src/layout/strip/row.ts
- size: design
- cause: turned footprint becomes a soft preference ignored in mixed rows
- confidence: sure

## Focus succession can project different departure state for each view of one container
- where: src/showing.ts:315 (askHost)
- scenario: Mount two hosts for a container with the same custom strategy, one compact and one wide. Its depart hook uses its supplied viewport to pick which remaining child to show. When the focused child moves out, the projection runs the hook with each host's own viewport and merges both sets of visible children. The move commits only the first host's hook result to shared state, so focus can go to the child predicted by the other host and then withheld by both.
- evidence: read
- severity: medium
- fix: src/collapse.ts, src/store/participants.ts
- size: design
- cause: the querying host supplies the context for every departure participant
- confidence: sure

## Visibility answers can survive a change of the nested strategy registry
- where: src/showing.ts:506 (layoutAnswerInputs)
- scenario: A headless navigation host asks about the same tree with two registries that use the same outer strategy but different implementations of a nested container's strategy. The nested strategies report different limits, and the outer strategy's shownChildren uses those limits to decide whether the nested pane fits. The truth-view memo reuses the first answers because it keys on the outer strategy and omits the registry layoutRow uses to resolve the nested strategy.
- evidence: read
- severity: low
- size: line
- cause: nested strategy registry omitted from visibility cache key
- confidence: sure

## Strict split ignores overflow reported only on the leading edges
- where: src/split-fit.ts:171 (placementShortfall)
- scenario: Register a custom renderer for a strict split's new strip. It keeps pane slot rectangles inside the viewport and reports 15px of left overflow for content extending beyond its slots. With all floors met and overflow.w and overflow.h at zero, the split is accepted despite the strategy reporting that the content extends outside its allotted width. Top overflow is missed in the same way.
- evidence: read
- severity: low
- size: line
- cause: overflow check reads right and bottom fields only
- confidence: sure

## Preview snapshots give null-prototype option dictionaries inherited keys
- where: src/same-config.ts:90 (snapshotConfig)
- scenario: A custom strategy receives a nested null-prototype dictionary of pane options and looks up a pane named `toString`. With no entry for that pane, a hand-set split preview copies the dictionary into an ordinary object and the lookup returns an inherited function, whereas the original options return undefined. The preview should keep the same lookup semantics as the split.
- evidence: read
- severity: low
- size: line
- cause: plain record snapshots always use Object.prototype
- confidence: sure

## Files read

src/response-limit.ts
src/run-strategy.ts
src/same-config.ts
src/showing.ts
src/space.ts
src/split-fit.ts
src/split-types.ts

<!-- done: 6 findings, files read: 7 -->
