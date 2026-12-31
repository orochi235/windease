## Mounted roots make existing descendant geometry look stale
- where: src/focus/revealed.ts:151 (undrawnGeometry, drawnBranch)
- scenario: Register a root container, show its child containers, and lay them out without calling showNode on the root. The root already renders its children, as rendersSubtree and rootShowing recognize. When a focused pane moves into one of those child containers, its existing siblings also get treated as newly shown because drawnBranch rejects the mounted root. With a measured destination whose strategy gives those siblings usable placements, even an existing sibling that the host's undated geometry marks unplaced is counted in the move announcement's position. Its geometry should still apply.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: mounted root renderedness omitted from the historical branch test
- confidence: sure

## Drawing with a stable filter can keep a headless tab view rerendering indefinitely
- where: src/focus/strategy-visibility.ts:479 (noteHeadlessStrategy)
- scenario: A React component draws its stack with runStrategyForContainer and calls useStack outside a Container scope to render the tab model in the same component. Give the draw a stable includeChild predicate. runStrategyForContainer wraps it in a new guard each draw. The structural comparison in noteHeadlessStrategy sees a different function each time and publishes a fresh headlessLayoutSnapshot. watchHost schedules the useStack subscriber, whose rerender draws again and produces yet another snapshot even when the filter, layout inputs and store have settled.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/layout-node-adapter.ts
- size: function
- cause: transient filter wrapper used as snapshot identity
- confidence: sure

## A flow container's outgoing comparison loses its child filter
- where: src/focus/strategy-visibility.ts:690 (captureOutgoingLayouts)
- scenario: Attach a flow host to a row ordered [Editor, Filtered, Notes], with includeChild excluding Filtered. Focus Editor. In one transaction change the container's nominal strategy ID and reorder Editor one slot later across Filtered. The visible order stays [Editor, Notes]. The outgoing capture returns an empty list because the parent uses flow, so the previous layout uses no host filter and counts three peers while the current layout counts two. The announcer reports a move to position 1 of 2 even though nothing moved on screen.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: outgoing flow projection discards host admission
- confidence: sure

## A redraw during a config change can replace the inputs used to compare the old order
- where: src/focus/revealed.ts:32 (previousArrangement)
- scenario: Draw a headless row ordered [Editor, Notes, Search] with all three visible. Focus Editor. In one transaction update the row config and reorder Editor behind Notes. A config listener redraws synchronously, using includeChild to exclude Notes under the new config. The old arrangement still had three reachable peers and the final arrangement has two. With no strategy change previousArrangement supplies no retired layout, so the old-order projection reads the new headless filter too. Both projections see [Editor, Search] and the announcer suppresses the position change.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts, src/focus/strategy-visibility.ts
- size: design
- cause: prior config paired with the latest renderer inputs
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
