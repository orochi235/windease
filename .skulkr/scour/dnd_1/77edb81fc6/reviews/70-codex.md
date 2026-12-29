## Tear release asks the drop resolver in the wrong coordinates
- where: src/dnd/DragEngine/commit/drop.ts:25 (commitDrop)
- scenario: A floating ancestor has a preview-adjusted hit point and a resolver that rejects one region. Release sampling resolves the adjusted point and accepts the tear, but the extra resolver call uses the raw cursor and can reject a different region, so an accepted tear does not land.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: duplicate resolver call uses the unadjusted cursor
- confidence: sure

## A rendered target reader can stop the controller's permanent frame loop
- where: src/dnd/DragController.ts:480 (requestFrame)
- scenario: A registered element reader returns its element during hover sampling but throws when the controller enumerates shadow roots, such as when its host is tearing down. The exception escapes the frame callback after the handle is cleared. With the drag still active and the cursor stationary, subsequent frames never resample the target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame continuation is outside exception handling
- confidence: sure

## A live destination filter can leave the hover verdict stale
- where: src/dnd/DragEngine/accept/trial.ts:130 (trialFor)
- scenario: Give a mounted destination an includeChild predicate backed by a host-side filter toggle and set accepts.max to 2. With one incumbent filtered out, the arriving pane and one incumbent fit. Turn the filter off while the cursor stays at the same seam. The trial still sees the same host object, store version, plan, and natural sizes, so hover keeps the old accepted verdict even though the host now includes the third pane and release refuses.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: trial dependencies omit child filter answers
- confidence: sure

## A drag can move a source after its containing tab goes out of view
- where: src/dnd/DragEngine/accept/site.ts:80 (sourceFree)
- scenario: Start dragging a pane inside the active tab of a stack, then select another tab programmatically during the drag. The old tab remains lifecycle-visible while its strategy withholds it. An outside drop still moves the pane because the source check only inspects lifecycle, despite the destination check rejecting a target in that same withheld branch.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: source visibility ignores the drawing strategy
- confidence: likely

## Splitting clears a resize-locked pane's fill setting
- where: src/dnd/DragEngine/accept/intent.ts:54 (checkIntent)
- scenario: In a strip, give a pane placement.fill=true and lock.resize=true, with no explicit size or share. Split it onto another pane. Preflight and the store's split guard both permit the drop, then the split's forced arrival patch clears fill, a reserved extent key the resize lock guards.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: resize validation omits fill
- confidence: sure

## An empty drawn-placement map suppresses the stack-size fallback
- where: src/dnd/DragEngine/commit/tear.ts:104 (tearSizeReader)
- scenario: A headless host with a known stack frame supplies an empty drawn-placement map before laying out its first frame. The source tab has no explicit or measured size. The empty map produces a truthy pair of undefined sizes, so the engine skips the stack layout and fails to supply the body dimensions for the tear.
- evidence: read
- severity: low
- fix:
- size: line
- cause: map presence is treated as a usable measurement
- confidence: sure

## A stack join can rewrite an unrelated controlled order through a landing hook
- where: src/dnd/DragEngine/commit/apply.ts:76 (applyDrop)
- scenario: Join an existing uncontrolled stack whose strategy has a land hook that moves a pane into another container with registered order control. The structural-safety tests already exercise such store-writing hooks on ordinary inserts. On a stack join, the plan bypasses the controlled-order snapshot and comparison, so the hook changes the controlled order without offering it to the owner or rolling the drop back.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: order protection is scoped to insert and cell plans
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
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

<!-- done: 7 findings, files read: 14 -->
