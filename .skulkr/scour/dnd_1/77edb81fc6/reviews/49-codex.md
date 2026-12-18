## A throwing shadow observer can leave a finished drag's shadow scroll listeners attached
- where: src/dnd/DragController.ts:803 (bindWindowScroll)
- scenario: A drag starts in one shadow root and has a target in another. A watcher registered through watchDragShadows throws on the first removal notification. Cancellation removes that first scroll listener and aborts the rest of the cleanup. The other root retains its listener and the controller retains its release metadata and non-null scroll-unbind function, preventing the next drag from rebinding scroll.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: observer exceptions interrupt teardown
- confidence: sure

## An explicitly linked scroll wrapper can scroll before it starts clipping its own target
- where: src/dnd/DragController.ts:172 (targetBounds)
- scenario: Register an absolutely positioned target inside an overflow-auto scroll wrapper, with a positioned ancestor outside the wrapper supplying its containing block. The same registration explicitly supplies that wrapper as scrollEl. The auto-scroll path uses the wrapper, but clipping skips it on the positioned-child early continue, so a point over the exposed part of the target outside the explicitly supplied viewport still arms a drop. The scrollEl contract says its viewport clips a contained target.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: line
- cause: explicit clip is behind the containing-block skip
- confidence: sure

## Redirecting a structural drop through a dissolving hover ancestor refuses the drop before applying that ancestor's policy
- where: src/dnd/DragEngine/accept/check.ts:55 (admitsOutcome)
- scenario: A target outer group is marked autoUnsplit and contains the source and a nested destination group. The outer registration resolves a stack intent onto a child of the nested group. The stack operation leaves the nested group as the lone survivor and promotes it, removing the hovered outer group. Admission returns false solely because the hovered group no longer exists, even though the nested destination survives and the outer group would have allowed the drop. An ordinary insert is allowed to dissolve its original destination and still gets that destination's pre-drop options and policy.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: redirected hover has no pre-drop fallback
- confidence: likely

## Keyboard admission loses the promoted pane's natural measurement
- where: src/dnd/DragEngine/accept/check.ts:151 (reparentChecks)
- scenario: Move a pane by keyboard out of a two-child autoUnsplit group into that group's parent. The other child is promoted into the parent and has content sizing; its natural measurement still belongs to the old group when admission runs. A policy requiring this pane's known natural width refuses or accepts using missing geometry, while the corresponding pointer drop supplies the original host through DropSite.promoted.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: keyboard site omits the departure measurement source
- confidence: sure

## A release can commit an insertion seam that moved during release notification
- where: src/dnd/DragEngine/engine.ts:603 (commitDrop)
- scenario: With the frame scheduler, release at a point that produces a new hover. A drag subscriber expands a toolbar or moves the target's children and calls refreshHoverGeometry, moving the insertion seam at that point while leaving it inside the same target. The resample is queued, the registration and resolver identities still match, and the immediate commit uses the old seam. Release should resolve against the geometry it commits into.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: release validates target identity without recomputing its intent
- confidence: sure

## Insert admission skips the destination strategy when that destination auto-unsplits
- where: src/dnd/DragEngine/accept/check.ts:239 (admitsTarget)
- scenario: Move the last pane out of an autoPrune group into its parent, an autoUnsplit destination with that group as its only child. The insert promotes the arrival through the destination. If the destination strategy's canAccept refuses such inserts, its refusal is ignored because lookup uses only the post-drop node, which no longer exists. The destination's policy and options fall back to the original destination but its strategy never runs.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: strategy resolved only after destination removal
- confidence: sure

## Collapse verdicts can retain every transient target for the duration of a drag
- where: src/dnd/DragEngine/accept/verdicts.ts:38 (AcceptVerdicts.answer)
- scenario: A headless host virtualizes empty drop trays and scrolls through new tray IDs during a drag. Its collapse layout asks drag.accepts for each new tray. Removing a tray registration only increments the generation, so the verdict map keeps each old ID until the gesture ends. Memory should track live or recently used trays with a bound, rather than every tray visited.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: invalidation leaves obsolete map entries
- confidence: sure

## Drop capacity ignores the destination host's child filter
- where: src/dnd/DragEngine/accept/check.ts:175 (itemsIn)
- scenario: A ContainerHost renders a two-slot grid using includeChild to exclude an ordinary visible utility child. It already draws one pane and has one free slot. Dropping a second included pane is refused because canAccept sees three children, including the utility child that the mounted strategy never lays out.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: admission projects store children without the host's inclusion predicate
- confidence: sure

## A saved collapse callback can answer for a different drag inside a store operation
- where: src/dnd/DragEngine/engine.ts:349 (tryBegin)
- scenario: Save collapseDrag while dragging a panel accepted by a target configured with accepts.kinds for panels only. Cancel, start dragging a tool, and ask the new callback about that target so it keeps false. Ask the saved callback inside Store.transact. The shared verdict table returns the tool's false for the panel, whereas the saved callback's ids still name the panel and the same callback correctly answers true outside the operation.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/verdicts.ts
- size: function
- cause: per-drag answers stored in a table keyed only by target
- confidence: sure

## A drop-target attribute reaction can reinstall drag listeners after cancellation
- where: src/dnd/DragController.ts:355 (constructor)
- scenario: A custom element registered as a drop target cancels the gesture from its data-drop-target attributeChangedCallback. Nested state notification removes the attributes and unbinds the window and shadow listeners. The original active-state subscriber then resumes and binds them again even though state() is null, leaking the safety net and interfering with the next drag's document binding.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: active-state notification continues after synchronous cancellation
- confidence: sure

## A headless drag can get the mounted strategy without its registered natural sizes
- where: src/dnd/DragEngine/accept/check.ts:182 (itemsIn)
- scenario: Attach ContainerHosts for the source and destination, supply natural sizes through the hosts, and create a headless DragEngine without the optional naturalSizeOf override. The destination's mounted canAccept can check a content-sized item's width, but itemsIn supplies no measurement even though the hosting layout has one. Keyboard admission with the same hosts falls back to host measurements and can accept the same move.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: drag admission only consults the optional adapter reader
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
