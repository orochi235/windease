## Hover caches acceptance across changes to host policy state
- where: src/dnd/DragEngine/accept/trial.ts:145 (trialFor)
- scenario: A host registers a stable acceptPolicy callback that reads whether its destination is busy from application state. The callback initially vetoes a drop. While the pointer remains over the same insertion slot, the application finishes its work and clears the busy flag without changing the Windease store or replacing the callback. Pointer moves still show rejection because the plan, registration identity and measured inputs match the cached trial. Releasing clears the cache and can perform the drop even though the hover was showing rejection.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: policy result cached without a host state dependency
- confidence: sure

## A single drop can need more collapse verdicts than the settling cache can hold
- where: src/dnd/DragEngine/accept/verdicts.ts:53 (AcceptVerdicts.answer)
- scenario: A dashboard has 33 sibling empty drop containers and a collapse policy that asks drag.accepts(id) for each. A destination strategy admits the drop only when all 33 siblings are open, and each sibling's own acceptance succeeds. The destination's prospective row asks about all 33 in one operation. Settling fills their answers, evicts at least one, and reruns the trial with at least one missing answer read as false. The fill set prevents refilling the evicted answer, so the drop is refused despite every individual answer being true.
- evidence: read
- severity: low
- size: function
- cause: eviction during settlement of a single verdict set
- confidence: likely

## Admission drops natural sizes from the headless layout
- where: src/dnd/DragEngine/accept/check.ts:182 (itemsIn)
- scenario: A headless renderer lays out a destination with measured sizes for its content-sized residents, then registers bounds with DragEngine using its default options. The rendered row has the measurements in its recorded layout context. Admission replaces that context's natural reader with the float-host lookup, which has no entry for the headless renderer. A custom canAccept that sums the resident widths receives missing widths and can accept an arrival that the actual measured row has no room for.
- evidence: read
- severity: medium
- size: function
- cause: measured layout context overwritten by a narrower lookup
- confidence: sure

## Tear sizing discards measurements already supplied to the stack layout
- where: src/dnd/DragEngine/commit/tear.ts:94 (tearSizeReader)
- scenario: A headless renderer supplies natural measurements when laying out a stack through a strategy wrapper that sizes from them. It registers the stack's bounds with a default DragEngine and omits tearSize so the floated tab takes the body size. The sizing reader uses the stack's layout context but replaces its natural measurements with the float-host lookup. With no mounted float host the sizing layout can return a different body size from the one the renderer shows, and that wrong size becomes the floated tab's preferredSize.
- evidence: read
- severity: low
- size: function
- cause: measured stack context overwritten by a narrower lookup
- confidence: likely

## Starting a drag from a drop attribute reaction can reuse the previous pointer session
- where: src/dnd/DragController.ts:330 (constructor)
- scenario: A custom element used as a drop target observes data-drop-target. On removal it starts a new controller drag with a different pointer ID, for example when chaining a pending second touch after the first drop. The controller clears the attribute before ending the previous pointer session. The new drag's subscriber sees the old session still set, so followPointer skips binding the new one. The old cleanup then returns on the state identity check. The new pointer's release is ignored by the old listener, or missed entirely if that listener is already settling the first release.
- evidence: read
- severity: low
- size: function
- cause: synchronous DOM notifications precede pointer-session teardown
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

<!-- done: 5 findings, files read: 13 -->
