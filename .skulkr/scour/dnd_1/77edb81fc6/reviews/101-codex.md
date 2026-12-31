## The hovered ancestor’s policy loses the promoted wrapper’s natural size
- where: src/dnd/DragEngine/accept/check.ts:575 (itemsIn)
- scenario: Drag one pane of a two-pane auto-unsplit group onto the other to split it, using the outer container’s resolver. The new wrapper replaces the dissolved group, as in DragEngine.accept.test.ts’s “shows the hovered policy the wrapper that replaced an unsplit target” case. If the incumbent is content-sized, the outer policy gets the new wrapper with no natural measurement from its known incumbent. The measurement fallback is gated on the incumbent originally being a child of the container whose policy is running, and the new wrapper has no mounted box yet.
- evidence: read
- severity: medium
- size: function
- cause: wrapper measurement gated on the original parent
- confidence: likely

## Equivalent strategy objects defeat the hover trial cache
- where: src/dnd/DragEngine/accept/trial.ts:146 (trialFor)
- scenario: A headless host supplies getStrategy as a lookup that returns a fresh object built from the same strategy and the same canAccept function. Each sample of an unchanged insert gets a new originalStrategy identity, so DropTrials misses its cache and runs the move trial and policy again. The strategy input validator also compares by identity. The policy contract promises reuse while the plan and inputs hold, and sameSite explicitly accommodates lookups returning fresh objects.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: identity comparison for equivalent lookup results
- confidence: sure

## A redirected arrival can change the acceptance rule that judges it
- where: src/dnd/DragEngine/accept/check.ts:230 (admitsRedirect)
- scenario: A routing inbox sends a pane to a destination whose land hook closes intake by setting accepts to false once it receives a pane. A direct drop succeeds using the destination’s original accepts value, then closes intake. A routed drop uses the destination’s changed config as its originalTarget, refuses the same arrival, and rolls back. Conversely, opening intake in land lets a routed drop enter a destination whose accepts was false before the move.
- evidence: read
- severity: medium
- size: function
- cause: post-arrival config used as the redirect’s admission baseline
- confidence: sure

## The tear documentation uses clipped hit bounds to explain layout coordinates
- where: src/dnd/DragEngine/commit/tear.ts:50 (layoutFrame)
- scenario: A headless host supplies bounds with x=100 and an unclipped frame with x=0 for a partly clipped target. Releasing at screen x=120 without a contentPoint callback writes layout x=120 at unit scale. The tear section of docs/concepts.md tells this host that the corner is relative to bounds, which gives x=20. It also describes fallback body sizing in terms of bounds even when the stack supplies a frame or layout extent.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: documentation conflates hit geometry and layout geometry
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts
<!-- done: 4 findings, files read: 15 -->
