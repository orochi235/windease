## An overlap pane with no maximum stops growing sooner than one with a finite maximum
- where: src/layout/strip/bounds.ts:18 (resizeCeiling)
- scenario: In a 200px overlap strip with two 100px panes, drag the first seam 50px past the viewport edge. The first pane stops at 200px with no maxSize. Add maxSize.w = 400 and the same drag produces 250px, even though an absent ceiling should permit at least as much travel as a 400px ceiling.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: absent maximum replaced with the viewport extent on the overlap path
- confidence: sure

## A capped follower can keep a redistribute seam stationary while its pane shrinks
- where: src/layout/strip/drag/travel.ts:53 (shareOut)
- scenario: In a 300px start-aligned strip put an automatic pane before a 100px fixed pane and a 100px fixed follower capped at 100px. All three render at 100px. Drag the seam after the middle pane 40px left. The middle shrinks to 60px and the automatic pane grows to 140px, leaving the seam at x=200. The preceding pane can hold at 100px and leave 40px free at the end, allowing the seam to reach x=160.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: leftover shrink is assigned to panes before the seam
- confidence: sure

## Dragging an end-aligned overlap seam to the fit point can jump the first pane to zero
- where: src/layout/strip/drag/travel.ts:87 (extentForTravel)
- scenario: In a 200px end-aligned overlap strip with fixed widths 150 and 100, drag the first seam left 50px. A first width of 100px lands at x=100 and preserves both panes. Every smaller width also lands at x=100 because end justification takes over. The inverse returns its far endpoint of 0px, so reaching the fit point closes the first pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: seam inversion returns the far end of a flat interval
- confidence: sure

## Centered stepped drags can snap to the farther seam position
- where: src/layout/strip/drag/dispatch.ts:113 (dispatchStrip)
- scenario: Start with two fixed 100px panes in a 206px centered row using a 10px step. The seam sits at x=103. Drag it to x=106.25. The continuous solution asks for width 106.25 and rounds to 110, which fills the row and lands the seam at x=110. The current step at x=103 is 3.25px from the pointer, while x=110 is 3.75px away.
- evidence: read
- severity: low
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: snapping in width units across the transition out of justified slack
- confidence: sure

## Redistribute is documented as writing one pane but can overwrite fixed siblings
- where: src/layout/strip/config.ts:27 (StripConfig.resizeMode)
- scenario: Put two fixed 100px panes in a 200px strip using default redistribution. Drag the first seam right 20px. The strategy writes 120px to the first pane and 80px to the fixed sibling, so an application using onPlacementChange receives a resize proposal for the sibling despite the config contract saying that only the dragged child is written and that unconstrained siblings absorb the delta.
- evidence: read
- severity: low
- fix:
- size: line
- cause: public config documentation still describes the simple redistribution path
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 5 findings, files read: 7 -->
