## Hover trials keep stale measurements for the same drop plan
- where: src/dnd/DragEngine/accept/outcomes.ts:36 (DropTrials.reuseOrRun)
- scenario: Drag a content-sized pane into a target whose canAccept checks natural width. After the pane's measured content grows, move again over the same insertion seam without any store mutation. The cache reuses the old acceptance and projected outcome even though the host's natural-size reader now reports a larger width. Commit runs acceptance again and can refuse a drop still advertised as accepted.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/accept/trial.ts
- size: design
- cause: cache validity ignores host measurements
- confidence: sure

## One drag can retain an unbounded number of trial outcomes
- where: src/dnd/DragEngine/accept/outcomes.ts:39 (DropTrials.reuseOrRun)
- scenario: A custom grid drop resolver translates pointer coordinates plus auto-scroll offset into grid rows. Keeping a drag at the scroll edge produces a new cell plan for each row crossed without changing the store version. Every distinct plan and its trial reader stay reachable until drag end, even though only the current seam needs a preview.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: unbounded per-drag plan cache
- confidence: sure

## A dissolving insert target bypasses its drop rejection policy
- where: src/dnd/DragEngine/accept/check.ts:82 (admitsOutcome)
- scenario: Put the dragged pane in a one-child autoPrune group inside an autoUnsplit destination, itself under a root. Set the destination's accepts to false, then drop the pane directly on that destination. The trial prunes the old group and lifts the pane through the destination, and the missing-container branch returns true without checking accepts or the destination's acceptPolicy. A destination configured to refuse every drop still accepts this gesture.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: disappearance short-circuits admission
- confidence: sure

## An acceptance policy can mutate live placement data during a trial
- where: src/dnd/DragEngine/accept/check.ts:283 (policyVerdict)
- scenario: A drop policy sorts a pane's custom placement tags before comparing them with the destination's tags. Checking Array.isArray on the unknown placement field allows sort without a type assertion. nodeToLayoutItem only shallow-copies placement, so sort changes the live store's array. The write guard and trial rollback miss it, even when the policy returns false.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: policy items share nested truth references
- confidence: sure

## Hover admission scans the source and unrelated ancestors on each new seam
- where: src/dnd/DragEngine/accept/trial.ts:110 (trialFor)
- scenario: Drag from a large strip into an empty target and first hover it, or drag into a small strip and move through distinct seams. A cache miss runs moveNode inside the pointer sample, which filters the whole source order and settles pins in the source and its parent before asking canAccept. This scales with the source and ancestor orders even when the target's prospective item count stays fixed.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/landing.ts, src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: full transactional move on the hover path
- confidence: sure

## A disappearing DOM layer leaves the same target's cached policy in effect
- where: src/dnd/DragEngine/engine.ts:413 (sample)
- scenario: Register two element layers for one target with the same insertion seam. The upper layer refuses via acceptPolicy and the lower layer accepts. Hide the upper element with CSS without removing its registration, then sample the same point. The live merged target switches to the lower layer, but its outer identity and trial key stay the same. The lower target still appears rejected, and releasing there never reaches the fresh commit check.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/accept/trial.ts
- size: function
- cause: cache key ignores changes to the effective layer
- confidence: sure

## Ending a headless drag leaves the active scroller's pending travel intact
- where: src/dnd/DragEngine/engine.ts:623 (clear)
- scenario: A headless host implements scroll.by with fractional travel accumulated until it can scroll a whole unit, and implements reset to discard the remainder. Cancel or release while the pointer still holds the scroll edge. The engine forgets the target without calling reset so the next drag starts with the first drag's remainder and scrolls early.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: scroller teardown drops the id before resetting the host
- confidence: sure

## Kept collapse verdicts survive changes to the target's acceptance
- where: src/dnd/DragEngine/accept/verdicts.ts:29 (AcceptVerdicts.answer)
- scenario: A collapse policy expands an empty rail when drag.accepts(rail) is true. Prime that verdict during a drag, then change the rail's accepts to false while hovering its parent. When the parent's next admission trial lays out the rail, the existence of a kept verdict prevents scheduling a fresh check. It continues to expand for the trial even though the current rail now refuses the drag.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: design
- cause: kept verdicts have no store or registration validity check
- confidence: sure

## A controlled drop can hand the host a different order from the admitted preview
- where: src/dnd/DragEngine/commit/apply.ts:51 (applyDrop)
- scenario: Attach a custom strategy whose documented land hook sorts incoming children into title order with setChildOrder. Drag a child from another parent into this controlled destination. The trial runs land, and acceptance and layout preview see the sorted order. Commit discards the trial's order and calls commitControlled to reconstruct a positional insertion from the original tree. A host applying the callback's nextChildIds produces a different order from the one the drop preview displayed.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: design
- cause: controlled commit rebuilds an already-tried outcome
- confidence: sure

## A promoted survivor loses its known natural size in drop admission
- where: src/dnd/DragEngine/accept/check.ts:181 (itemsIn)
- scenario: Drag one pane out of a two-child autoUnsplit group onto its grandparent. The grandparent's trial children now include the promoted survivor alongside the dragged pane. A content-sized survivor was measured by the disappearing group, but admission asks the grandparent for its measurement before it has mounted there. A canAccept that uses the natural width to check capacity sees missing width, while the trial layout's measuredPreviewSize can recover it from the old host.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts
- size: function
- cause: old-parent measurements are preserved only for the dragged child
- confidence: sure

## The pointer controller accesses the DOM outside the prescribed adapter paths
- where: src/dnd/DragController.ts:74 (rectOf)
- scenario: The DOM host reads getBoundingClientRect and computed styles, binds window and shadow-root listeners, and stamps element attributes from src/dnd/DragController.ts. This puts DOM reads and writes outside both src/react and the *-dom.ts adapters required by the audit boundary. Calling this entry point with a target invokes browser measurement directly.
- evidence: read
- severity: low
- fix: src/dnd/DragController-dom.ts
- size: design
- cause: DOM host is located under a core filename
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

<!-- done: 11 findings, files read: 13 -->
