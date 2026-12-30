## A drop can replace its destination in place and skip the original destination’s refusal
- where: src/dnd/DragEngine/accept/check.ts:218 (admitsOutcome)
- scenario: A destination has `accepts: { kinds: ['image'] }` and a mounted routing strategy moves an arriving text pane to another container. The hook then removes the original destination and creates a permissive container with its ID. The trial asks the replacement’s config and strategy, and the text pane can land. The original destination’s admission should still apply when it disappears, just as when a drop dissolves it without reusing the ID.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: destination presence checked by ID alone
- confidence: sure

## A stationary accepted hover can change its preview tree without notifying subscribers
- where: src/dnd/DragEngine/engine.ts:520 (takeSample)
- scenario: A headless host renders an accepted preview from `previewOutcome` when the drag subscription fires. While the pointer stays put, a store update changes the target pane’s title or placement and the next frame runs a fresh accepted trial. The candidate, cursor and target bounds are identical, so subscribers keep the preview from before the update. Reading `previewOutcome` directly at that point returns the changed tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview outcome comparison is limited to order-control changes
- confidence: sure

## Split admission requires float cleanup even when the configured source wrapper preserves the float
- where: src/dnd/DragEngine/accept/intent.ts:62 (checkIntent)
- scenario: Float a tab onto a desktop at a new preferred size, then set its `lock.resize`. Drag it onto a split edge of a target configured with `drop.wrap: { strategyId: 'desktop' }`. The source has a float size record and no fixed placement size. Admission attempts to validate restoring the pre-float preferred size and refuses. The configured source wrapper path in `splitInto` leaves the source’s float metadata alone when there is no docking strategy, so this split does not require that resize permission.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts
- size: function
- cause: admission assumes the source goes directly into the split
- confidence: sure

## Redirected tears are checked as ordinary drops
- where: src/dnd/DragEngine/accept/check.ts:191 (admitsRedirect)
- scenario: Tear a tab out of a stack onto its desktop ancestor. That desktop’s attached landing strategy routes the floated pane to a second desktop whose config says `accepts: 'tear'`. The redirect check constructs a candidate with only the target ID, so the second desktop refuses a drop that the engine actually executed as a tear. The same missing flag makes the redirected strategy’s admission see the old docked measurement that tear admission normally omits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redirect drops the tear flag
- confidence: sure

## Subscribing from a shadow-root notification delivers the same attachment twice
- where: src/dnd/DragController.ts:489 (announceDragShadow)
- scenario: A shadow observer adds a second observer when the drag first enters a shadow root. `watchDragShadows` immediately replays the followed root to the new observer. The in-flight iteration over the live listener set then visits the new observer and sends the same attachment again. An observer mounting one resource per attachment can leave the first resource behind when it processes the single removal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subscription replay overlaps live listener iteration
- confidence: sure

## A tear started from a separate tab strip can take its size from another view
- where: src/dnd/DragController.ts:817 (tryBegin)
- scenario: Mount the same stack at two sizes under one controller. Draw each tab strip beside its registered stack body, as in the documented stack layout and the portaled strip pattern in the TearOut story. In the first view, tear a tab using its strip grip. The grip is outside both registered bodies, so the controller records no initiating layer. The tear size reader then takes the last mounted body’s dimensions, even though the drag started in the first view.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: source view identified only by containment in the body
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
<!-- done: 6 findings, files read: 15 -->
