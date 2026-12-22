## A window raise can leave a shaded fallback above the raised window
- where: src/store/focus/focus.ts:157 (raisedRank)
- scenario: Use a desktop with minimize: 'icon' and a full icon grid. Minimize a front window so it remains visible as an overlapping shade, then call store.raise on a window below it in the same layer. The raise excludes the shade from its peers because isIcon returns true. It can skip the raise entirely if the requested window leads the remaining peers, although desktopGeometry puts the shade back into the window layer and placeWindows still paints it above the requested window.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: raise uses requested icon membership instead of resolved window membership
- confidence: sure

## A floating pane above a wrapped desktop cannot be raised
- where: src/store/focus/focus.ts:206 (raiseIn)
- scenario: Mount floatingStrategy(desktopStrategy()) with two visible, overlapping panes marked placement.floating in the same layer. Raise the first pane while the second covers it. The store finds the inner desktop and writes a desktop rank while retaining childOrder. The floating wrapper draws both panes itself and assigns depth by childOrder, so the second pane still covers the first.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: raise selects the inner desktop without checking which strategy draws the child
- confidence: sure

## Focus successor events declare an unreachable move reason
- where: src/store/events.ts:105 (StoreEvents)
- scenario: A typed focus.successor listener that handles both documented reasons, hidden and destroyed, fails an exhaustiveness check because it must also handle moved. Moving a focused pane into a hidden branch can trigger succession, but settle passes the blocking ancestor's lifecycle state. The sole emitSuccessor caller accepts only hidden and destroyed.
- evidence: read
- severity: low
- fix: src/focus/successor.ts
- size: design
- cause: the public reason union is wider than the emitted reasons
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
