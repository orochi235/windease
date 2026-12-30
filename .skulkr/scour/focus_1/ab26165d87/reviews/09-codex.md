## An explicitly stale unplaced measurement can veto a newly reachable strategy target
- where: src/focus/navigable.ts:53 (hasReachableRect)
- scenario: A headless renderer uses a strategy with a directional navigation hook. It changes the layout to open B beside focused A and the strategy chooses B before the renderer draws again. Its geometry still reports B as unplaced with a null rect and explicitly dates that answer as stale. The strategy-target branch rejects B before checking the current layout, so navigation falls back to geometry and cannot select B. The current layout's open answer should win over the stale placement veto, as it already does when the source has an old rect for B.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: unconditional unplaced check before geometry currency
- confidence: sure

## A headless announcement counts an explicitly unplaced sibling when another view is unresolved
- where: src/focus/announced-order.ts:29 (visibleOrder)
- scenario: Two headless hosts share a container without measured viewports. One admits only A and has no visibility query. The other admits Editor and Notes and uses a stack showing Editor. On an announced move of focused Editor into that container, the merged visibility answers are unknown for A, open for Editor and unplaced for Notes. The all-or-nothing shownChildren result makes visibleOrder count Notes and announce an ordinal out of three. The unknown answer for A should leave the explicit refusal for Notes intact.
- evidence: read
- severity: low
- fix: src/focus/announced-order.ts
- size: function
- cause: all-or-nothing fallback for per-child visibility
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts

<!-- done: 2 findings, files read: 8 -->
