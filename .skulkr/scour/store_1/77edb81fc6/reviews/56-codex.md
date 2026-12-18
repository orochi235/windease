## Raising a desktop window can change rank even when it already paints on top
- where: src/store/focus/focus.ts:134 (raisedRank)
- scenario: A desktop wraps a grid for its icon layer. Register an ordinary window, followed by a desktop icon, both at default rank. The window already paints above the icon. Calling raise on the window compares it with the later icon and writes rank 1, emitting a placement change even though the documented operation is a no-op on the top window. Desktop layout stacks the icon layer separately and never compares these two ranks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rank comparison includes icons from a separate paint layer
- confidence: sure

## Raising a wrapped desktop window moves the window and its siblings
- where: src/store/focus/focus.ts:118 (raiseRankMode)
- scenario: Use pageStrategy(desktopStrategy()) as in src/react/stories/Pages.stories.tsx, with two sized windows A and B on one page and no explicit x/y on either. Call store.raise(A). The outer strategy name starts with page, so the store moves A after B in childOrder. Desktop assigns cascade positions by that order, so both windows move when only A's paint depth should change. The same path is used by warp(desktopStrategy(), passes).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: desktop rank mode only recognizes the outer strategy name
- confidence: sure

## A removal listener can install a replacement pane control that the old event then deletes
- where: src/store/events.ts:287 (StoreEmitter emitAround)
- scenario: With a ContainerHost and a child A, handle node.unregistered by registering a replacement child under the same ID and calling host.registerPlacementControl for it. The outer unregistration has already committed, so both operations succeed. After the listener returns, the old event settles and wire.ts deletes the replacement's control by ID. A later resize writes to the store instead of calling the replacement's control.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: deferred cleanup uses the ID after listeners can reuse it
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts

<!-- done: 3 findings, files read: 8 -->
