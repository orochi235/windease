## Raising the front desktop window still writes a new rank when an icon follows it
- where: src/store/focus/focus.ts:134 (raisedRank)
- scenario: Put one visible desktop window before a visible desktop icon in child order, then call `store.raise(windowId)` with the desktop host attached. The window already paints above the icon, but the rank calculation treats the icon as a same-layer window and writes a higher rank, emitting a placement change for a raise that should be a no-op. Raising the icon itself can also write a rank that an inner grid never uses.
- evidence: read
- severity: low
- fix: src/layout/desktop/place.ts
- size: function
- cause: desktop rank peers ignore icon membership
- confidence: sure

## A desktop raise before the first layout changes cascade positions
- where: src/store/focus/focus.ts:117 (raiseRankMode)
- scenario: Register a root with the documented `strategyId: 'desktop'`, add and show two windows with preferred sizes and no explicit coordinates, and call `store.raise(first)` before attaching a ContainerHost or running the first headless desktop layout. Strategy lookup has no desktop fallback, so raising reverses the windows' child order. The first desktop layout assigns them each other's cascade positions. The same call with the desktop host attached writes a rank and keeps the order and cascade positions.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: desktop raise mode depends on prior strategy discovery
- confidence: sure

## A virtual desktop ignores the inner desktop's focus-raise option
- where: src/store/focus/focus.ts:84 (pendingRaises)
- scenario: Use the README's `pageStrategy(desktopStrategy())` composition with two overlapping windows on one page and `inner: { raise: 'focus' }`, where the pager declares the desktop's options. Focus the back window. The store checks only the pager's outer config, so focus changes while the window stays behind its peer. Calling `raise` explicitly takes the generic reorder path because the strategy is named `page(desktop)`, so it can swap cascade positions instead of changing depth alone.
- evidence: read
- severity: medium
- fix: src/layout/page.ts, src/focus/strategy-visibility.ts
- size: design
- cause: raise resolution stops at the outer strategy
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
