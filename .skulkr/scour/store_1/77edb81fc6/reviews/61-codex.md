## Raising a desktop icon writes a rank the icon layout can ignore
- where: src/store/focus/focus.ts:207 (raiseIn)
- scenario: A desktop uses grid for its icons and has two visible children with placement.icon set. Calling raise on the first icon writes a higher rank and emits a placement change. Desktop keeps the icon depths returned by grid, so the write does not raise the icon. Desktop window-layer rank handling should leave these grid icons alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: desktop icon and window depth rules conflated
- confidence: sure

## Focusing a child already on top leaves a blur listener's reorder outside the raise transaction
- where: src/store/focus/focus.ts:36 (focusNode)
- scenario: In a container with raise:'focus', focus A and then set childOrder to [A,B]. Subscribe to A's focus machine and call store.raise(A) when it blurs. Focus B. The frozen code has no includePotential path and pendingRaises returns empty because B is already last. A's blur listener runs after focus commits and reorders A outside any raise history bracket, so bracketed history can record focus and reorder separately. The ruling describes the desired bracket, but its premise differs from the frozen implementation. The current blur-listener test first lets focusing A put it last, so focusing B in that test has an actual reorder to bracket.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raise bracket depends solely on pre-commit reorder
- confidence: sure

## Raising a desktop window compares its rank with panes painted by an outer floating layer
- where: src/store/focus/focus.ts:144 (raisedRank)
- scenario: A container uses floatingStrategy(desktopStrategy()) with two sized desktop windows A and B and a third sized pane F marked floating. Give F rank 100 and put A above B in the desktop layer. Calling raise(A) writes rank 101 even though A already tops its own layer and can never overtake F. The floating wrapper filters F out of the desktop's inputs and paints it above the desktop as a separate layer. The redundant write emits a placement change and can create an undo entry for raising an already topmost desktop window.
- evidence: read
- severity: low
- fix: src/focus/arrangement.ts
- size: function
- cause: desktop detection drops enclosing wrapper membership filters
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
