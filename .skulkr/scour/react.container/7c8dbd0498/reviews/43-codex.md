## A scrolled sticky grid span handle starts its drag from the wrong row count
- where: src/react/AffordanceHandle.tsx:491 (AffordanceHandle.onPointerDown)
- scenario: In a grid with divided rows, give a pane ending at the last row sticky Y placement and use a smaller external vertical scroller around the fixed viewport. Scroll until the handle has a nonzero sticky offset, then begin a vertical span drag. The press origin is in the drawn track coordinates, but dispatchAtTrack subtracts the sticky offset from the move point alone. Grid resize subtracts the unadjusted press point from that adjusted move point, so even a tiny movement can shrink the pane by a row when the offset exceeds half a row stride. The initial span should change only in response to movement from the press.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: press and move points use different coordinate spaces
- confidence: sure

## Portaled preset children keep stale JSX order in a bound registry
- where: src/react/ParentContext.tsx:224 (useChildRegistry.snapshot)
- scenario: Render two keyed Panels under a Zone using React portals to separate external targets, then reverse the order of the portals in JSX. Both panels report their IDs through the Zone's context, but their shells are outside the bound host. The snapshot retains their previous slots and clears the new render observations, so the Zone still reconciles their store order to the old declaration. The current JSX order should decide their relative order when their DOM locations cannot supply it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bound snapshots discard render order for out-of-host entries
- confidence: likely

## Switching a strip to hide overshoot mid-drag can leave its hidden pane at the resize floor
- where: src/react/AffordanceHandle.tsx:92 (samePress)
- scenario: Start dragging a neighbor seam with destroy overshoot, shrink one pane partway, then change the strip's overshoot config to hide while the pointer is down. The seam still has the same ID, strategy and participants, so the press continues. Further travel can arm and commit the hide, but the press skipped capture because it began in destroy mode. Showing the pane again leaves it at the shrunken size because commitBury had no captured sizes to restore. A change that starts requiring a pre-drag capture should invalidate this press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: press identity omits bury behavior
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 3 findings, files read: 6 -->
