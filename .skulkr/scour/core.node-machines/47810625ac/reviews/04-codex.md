## The pixel-ratio observer accesses browser globals from core
- where: src/pixel-ratio.ts:20 (observePixelRatio)
- scenario: A canvas host imports the observer and subscribes in a browser → core reads window.devicePixelRatio and installs a media-query listener directly, where the repository's adapter boundary requires those browser operations to live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/pixel-ratio-dom.ts, src/index.ts
- size: function
- cause: browser observer lives in a core module
- confidence: sure

## A directional move plan advertises a slot the move cannot occupy
- where: src/move.ts:65 (resolveMove), src/move.ts:72 (resolveMove)
- scenario: In a strip ordered [A, P, B], pin P at slot 1 and resolve Right from A, with P the navigation target. The returned plan advertises slot 1 even though the pin calculation in resolveMove already knows A will occupy slot 2. A host following the keyboard guide and showing the returned destination previews the wrong slot on an unchanged tree. A reparent targeting a pinned child likewise returns its held index before moveNode routes the insertion around it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: plan exposes the requested index as the resolved destination
- confidence: sure

## A batch moved toward the end can be split by a pin despite a contiguous slot being free
- where: src/pinning.ts:74 (placeRunRespectingPins)
- scenario: With childOrder [A, B, C, P, D] and P pinned at index 3, call moveNodes([A, B], parent, 4). The helper receives free slots [0, 1, 2, 4] and falls back to slots 2 and 4, producing [C, D, A, P, B]. The documented batch lands as a run, which can be preserved at slots 1 and 2 without moving P.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback takes consecutive free-list entries without checking physical adjacency
- confidence: sure

## LayoutNode hides sizing hints that its adapter returns
- where: src/layout-types.ts:135 (LayoutNode)
- scenario: Create a child with hints.maxSize and hints.aspect, show it, and read it through getLayoutNodes. The adapter spreads both fields into hints, but the result type rejects access to either. A typed consumer of the exported projection cannot read the sizing values present in the returned object.
- evidence: read
- severity: low
- fix:
- size: line
- cause: projection type duplicates an outdated subset of NodeHints
- confidence: sure

## The LayoutNode contract points strategy authors to the wrong input shape
- where: src/layout-types.ts:127 (LayoutNode)
- scenario: Write a strategy for store-backed children and follow the type comment to use LayoutNode.isContainer or intrinsic meta. LayoutStrategy.layout supplies LayoutItem instead. A container child has no isContainer field in that input and item.meta reads placement state, so the proposed distinction cannot be made with that field and the metadata has a different meaning.
- evidence: read
- severity: low
- fix:
- size: line
- cause: public type comment describes a selector projection as strategy input
- confidence: sure

## Updating declared grid row tracks reverts a column seam drag
- where: src/reconcile.ts:117 (configPatch)
- scenario: Declare a grid with both tracks.cols and tracks.rows, then drag a resizable column seam. dispatchGrid writes the new columns to the stored tracks object. If the next render changes only the declared row tracks, configPatch copies the entire declared tracks object and the store restores the pre-drag columns. The row update should preserve the column sizes the gesture set because the column declaration did not change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declaration diff treats both track axes as one replacement
- confidence: sure

## The documented layout order hint never reaches a strategy
- where: src/node.ts:88 (NodeHints.order)
- scenario: Give two children different hints.order values in createNode and lay them out using runStrategyForContainer or ContainerHost. Both paths project the children through nodeToLayoutItem, which drops order, and LayoutItem.hints has no field for it. Even a custom strategy that wants to honor the documented layout preference receives neither value.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout-node-adapter.ts
- size: design
- cause: order exists only on the node hints declaration and selector projection
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts
src/node.ts
src/pinning.ts
src/pixel-ratio.ts
src/policies.ts
src/reconcile.ts
src/same-config.ts

<!-- done: 7 findings, files read: 12 -->
