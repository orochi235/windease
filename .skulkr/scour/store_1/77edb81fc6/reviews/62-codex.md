## Focusing a stack tab can open a raise transaction even when the raise is refused
- where: src/store/focus/focus.ts:108 (wouldRaise)
- scenario: In a stack with child order [A, B], no activeId and raise: 'focus', A is the displayed tab. With no pane currently focused, focus A. The preflight sees that A can be moved to the end, but raiseIn refuses because the resulting order would show B. The store emits a raise begin/end pair despite making no raise, contrary to the no-op transaction behavior pinned by the focus policy tests.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: function
- cause: preflight omits the visibility check
- confidence: sure

## Raising a wrapped desktop treats outer floating panes as desktop peers
- where: src/store/focus/focus.ts:150 (raisedRank)
- scenario: Host floatingStrategy(desktopStrategy()) and give three same-page, same-layer panes valid sizes. Put tiled A at rank 0, tiled B at rank 10, and a later floating pane F at rank 0. Call raise(F). The store walks through the floating wrapper to the desktop and changes F's rank to 11, even though the outer floating layer uses child order and does not forward F to desktop. Calling raise(B) now also changes B's rank even though B already tops every genuine desktop peer. Floating and tiled windows should use their respective stacking orders.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts, src/store/focus/focus.ts
- size: design
- cause: desktop raise ignores wrapper membership
- confidence: sure

## Raising a desktop icon writes a window rank the icon layout does not use
- where: src/store/focus/focus.ts:134 (raisedRank)
- scenario: Use desktopStrategy(gridStrategy) with two visible desktop icons. Call raise on the first icon. The rank calculation treats both icons as competing desktop windows and writes a new placement rank, so node.placementChanged fires. The desktop forwards the icons to grid, which keeps their original geometry and depth. Treat the icon strategy as the owner of icon stacking and avoid an ineffective rank write.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: function
- cause: window rank applied to delegated icons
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
