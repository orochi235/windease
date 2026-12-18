## Focus projection invents initial state for headless layouts drawn with undefined state
- where: src/focus/strategy-visibility.ts:389 (shownChildren)
- scenario: A headless host draws a registered custom strategy with undefined state after clearing the container's stored state. The strategy accepts undefined and uses it to show its default pane, while initialState supplies a different selection for newly initialized containers. A headless draw already recorded with undefined state works correctly, but if the host draws with a previously recorded explicit state and the store clears its state before the next draw, focus projection calls initialState and uses that new selection. A fresh headless draw with the state slot's undefined value passes undefined directly. The interim focus decision can exclude the pane that the store's cleared state would draw.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: function
- cause: projection treats cleared state as initialization
- confidence: likely

## A floating pane cannot be raised when its wrapper tiles with desktop
- where: src/focus/arrangement.ts:26 (desktopArrangement)
- scenario: Mount floatingStrategy(desktopStrategy()) and give two overlapping floating children usable sizes and the same layer. Call store.raise on the lower child. The arrangement reports desktop for the whole container, so raise updates placement.rank and keeps childOrder. The floating wrapper assigns z from child order within the layer and ignores rank, leaving the lower child underneath. The raise should move it above the other float.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: desktop lookup discards wrapper child routing
- confidence: sure

## Closing the last tab on an assigned page can focus a tab the stack does not draw
- where: src/focus/strategy-visibility.ts:349 (shownChildren)
- scenario: Use pageStrategy(stackStrategy) in assigned mode with A then B on page 0 and C alone on page 1. Set fallback to recent, select B then A so B is in tab history, then select and focus C. Unregister C. The store computes fallback while page 1 still exists, so B is ineligible and the active ID stays C. The focus projection filters the already-removed item list, which clamps to page 0, and applies recent fallback again with B now eligible. Focus can land on B, but the committed pager clamps to page 0 with the stale active ID and the stack draws A.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: prospective fallback selects from the post-removal page
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 3 findings, files read: 10 -->
