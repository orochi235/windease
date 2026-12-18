## A release can commit a seam the resolver has already withdrawn
- where: src/dnd/DragEngine/engine.ts:588 (commitDrop)
- scenario: A host's insertion resolver reads its current measured lanes. A subscriber to the accepted release sample synchronously removes a lane or disables the drop through that same resolver, while leaving the target bounds and registration in place. The resolver identity still matches, so the release proceeds with the old intent and index. The final hit test only compares the winning target ID, leaving the withdrawn drop armed.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: resolver identity used as a proxy for its current answer
- confidence: sure

## A contained body scroller can leave clipped drop targets active
- where: src/dnd/DragController.ts:112 (bodyClips)
- scenario: A height-constrained body uses `overflow: auto; contain: layout` while the root has visible overflow. Containment suppresses propagation of the body's overflow to the viewport. A descendant outside the body scrollport but inside the browser viewport still wins the hit test when no explicit scroll element was supplied, because the body clip is skipped.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: line
- cause: body overflow propagation check omits containment
- confidence: likely

## A dissolved insert destination bypasses its strategy admission check
- where: src/dnd/DragEngine/accept/check.ts:239 (admitsTarget)
- scenario: A panel is dragged from a one-child auto-pruning group into its immediate parent, which is itself set to auto-unsplit. The insert prunes the source group and promotes the panel out of the destination. The original destination's config and accept policy are retained for admission, but looking up its strategy on the resulting tree yields no node. The drop succeeds even if that destination's strategy always refuses drops.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/site.ts
- size: function
- cause: strategy lookup after destination removal
- confidence: sure

## Keyboard admission loses the natural size of an auto-unsplit survivor
- where: src/dnd/DragEngine/accept/check.ts:130 (reparentChecks)
- scenario: Move a panel by keyboard out of a two-pane auto-unsplit group into the surrounding container. The survivor is content-sized and its measurement still lives at the group's host. The pointer path looks there for the measurement, but the keyboard path only asks the new parent. A destination policy requiring the measured width refuses the keyboard move while accepting the equivalent pointer drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: keyboard site omits the projected promotion
- confidence: sure

## Cached hover trials miss a newly mounted strategy host
- where: src/dnd/DragEngine/accept/trial.ts:119 (trialFor)
- scenario: A registered headless drop target has a strategy available through `getStrategy`. Hover it, then attach a `ContainerHost` with that same strategy object while the drag is active. If the strategy's `land` hook assigns an incoming placement, the first trial had no host and did not run that hook. Subsequent samples with the same candidate reuse the earlier verdict and preview because the strategy identity is unchanged and there were no host inputs to read on the first trial. Release takes the new landing hook into account and can disagree with the displayed verdict.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts
- size: line
- cause: trial key omits the layout host identity
- confidence: sure

## An accept policy can change store data through a copied Map's keys
- where: src/dnd/DragEngine/accept/check.ts:303 (copyPolicyData)
- scenario: Store an object-keyed Map in strategy config, as the live admission tests do. A policy narrows the copied option with `instanceof Map`, iterates its key objects, updates a key field and returns false. The map is a copy but the key is the original config object. The mutation survives the refused trial and bypasses the store's policy mutation guard and journal.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: live object keys escape the policy copy
- confidence: sure

## A collapse verdict can outlive the pointer intent that produced it
- where: src/dnd/DragEngine/engine.ts:427 (sample)
- scenario: Hover an empty drawer where its resolver rejects the particular point, then have the layout host ask `drag.accepts(drawer)`, recording false. Move to a different target whose policy tests the drawer's collapse extent. The drawer now has no pointer intent and its ordinary insert would succeed, but the trial supplies the kept false answer. Moving between candidates does not invalidate that verdict, so the second target's hover can remain rejected until release clears it.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/verdicts.ts
- size: function
- cause: verdict generation ignores pointer candidate changes
- confidence: sure

## A saved collapse drag can report a replacement drag's verdict
- where: src/dnd/DragEngine/accept/verdicts.ts:27 (answer)
- scenario: Save the collapse drag for a panel, cancel it, and start a tool drag. Ask the new session whether a panel-only drawer accepts it, recording false. Inside a store transaction, ask the saved panel session the same question. It returns the shared kept false answer for the tool even though the saved session still identifies the panel. The same saved callback outside the transaction evaluates the correct source.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/verdicts.ts
- size: function
- cause: transaction fallback shares verdicts across drag sessions
- confidence: sure

## Tear hover repeats source-sized store work for every pointer sample
- where: src/dnd/DragEngine/accept/outcomes.ts:54 (reuseOrRun)
- scenario: Tear a tab from a long tab stack into an otherwise nearly empty floating ancestor. Even with an explicit `tearSize`, each pointer sample runs the full trial move and rollback, including rebuilding the source stack's child order. Hover admission work grows with the source stack while the destination's prospective item list stays small.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/dnd/DragEngine/accept/trial.ts, src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: cursor-dependent geometry prevents reuse of structural trial work
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 9 findings, files read: 13 -->
