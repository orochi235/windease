## Reorder announcements use the current render mode to reconstruct the old order
- where: src/focus/revealed.ts:43 (previousArrangement)
- scenario: A placed grid with maxItems: 2 has visible children A, B, C in that order and focus on A. In one transaction the host changes the grid to flow rendering and swaps B and C. The old order should have two reachable peers and the final order three. The comparison instead uses flow for both orders, so A appears to have stayed first of three and the announcement omits the change from first of two to first of three.
- evidence: read
- severity: low
- fix:
- size: function
- cause: prior parent record ignored when reconstructing arrangement
- confidence: sure

## A strategy ID change makes an outgoing flow layout forget its child filters
- where: src/focus/strategy-visibility.ts:690 (captureOutgoingLayouts)
- scenario: A flow ContainerHost draws A and C and filters out B from the order A, B, C. With A focused, a transaction changes the container's strategy ID and reorders A after B. The children still draw in the order A, C because flow ignores strategy IDs. The outgoing capture is empty, so the old projection admits B without the host filter. The reorder comparison sees a change in the reachable peer count and announces a move that the host never drew.
- evidence: read
- severity: low
- fix:
- size: function
- cause: early flow return discards renderer admission inputs
- confidence: sure

## A captured focus projection stays valid after its mounted strategy is replaced in the registry
- where: src/focus/strategy-visibility.ts:527 (recordLayoutSource)
- scenario: A canvas host uses a Map registry and a measured viewport. A drop trial reads which panes the host's strategy shows. Between two checks of the same trial, the application replaces the registry entry for that strategy ID with a strategy that withholds one of those panes. A fresh visibility query sees the replacement, but the saved dependencies still validate because the host, viewport, measurements, and pointer are unchanged. The cached trial can reuse its decision from the old layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: host dependency checks attachment without checking strategy identity
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 3 findings, files read: 4 -->
