## A landing hook can overfill the source container by routing the drop back
- where: src/dnd/DragEngine/accept/check.ts:148 (heldBefore)
- scenario: A source strip has one pane and `accepts: { max: 1 }`. The destination's land hook sends the pane back to that strip and moves a companion pane there too. The redirect check sees two children but uses Infinity as the original count because the strip was vacated. The strip grew from one child to two and should refuse.
- evidence: read
- severity: medium
- size: function
- cause: vacated container count replaced with Infinity
- confidence: sure

## A redirected hover keeps the verdict of a drop-target layer that has disappeared
- where: src/dnd/DragEngine/accept/trial.ts:127 (trialFor)
- scenario: A destination's land hook routes the pane to another container. That container has a base registration and an upper registration with a rejecting accept policy and a live `present()` callback. The upper layer becomes absent while the pointer rests, with no store write or registration update. The hovered destination and plan are unchanged, so the trial still rejects on behalf of the vanished layer. Release clears the cache, so the same drop can then succeed even while the preceding hover showed rejection.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/targets.ts
- size: function
- cause: effective registration of the redirect destination is absent from trial dependencies
- confidence: sure

## Collapse verdicts for a wide row can trigger quadratic work on every hover sample
- where: src/dnd/DragEngine/accept/verdicts.ts:114 (resolve)
- scenario: A dashboard has more than 32 empty sibling drop containers and a collapse policy that asks `drag.accepts(id)` for each so eligible containers open. A hover trial that lays out their parent records missing answers. Settling fills them with separate acceptance checks, each of which checks its destination through the sibling row again. Trimming then evicts answers the next sample needs, so the same pointer position can repeat the work. A linear strategy admission does not keep the full acceptance path linear in this case.
- evidence: read
- severity: medium
- size: design
- cause: per-target trial fan-out combined with eviction of the current working set
- confidence: likely

## A rotated SVG tear target supplies screen-box dimensions as its layout extent
- where: src/dnd/DragController.ts:631 (registerDropTarget)
- scenario: A host registers an outer SVG with a square viewBox as a float destination, then rotates it 45 degrees. The cursor is mapped back through the SVG transform, but `layoutExtent` returns null and the tear code divides the axis-aligned screen box by the per-axis scale. A 100 by 100 viewBox at unit scale therefore supplies roughly 141 by 141 to a float hook that clamps placement to its container. The hook can place a torn pane past the actual viewBox edge.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: layout dimensions inferred from a rotated bounding box
- confidence: sure

## A tear-only container admits redirected tears from outside its branch
- where: src/dnd/DragEngine/accept/check.ts:112 (admitsRedirect)
- scenario: Tear a tab from a stack onto its floating ancestor. That ancestor's land hook moves the tab into a separate branch with `accepts: 'tear'`. Redirect admission forwards `tear: true` to the second container based solely on the original plan kind. The documented tear-only filter should refuse because the tab did not come from a stack below that container.
- evidence: read
- severity: medium
- size: function
- cause: the original destination's tear classification is reused at a different destination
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

<!-- done: 5 findings, files read: 15 -->
