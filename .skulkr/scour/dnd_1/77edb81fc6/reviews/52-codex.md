## A dissolved destination skips its own strategy acceptance check
- where: src/dnd/DragEngine/accept/check.ts:239 (admitsTarget)
- scenario: Drag the final child out of an auto-pruning group into its auto-unsplitting parent, causing the parent to dissolve during the insert. The code falls back to the original target's config and accept policy, but looks up its strategy only after it vanished, so a registered canAccept that refuses the drop never runs.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: strategy resolved only from the post-drop node
- confidence: likely

## Accept policy copies break identity between a map key and a sibling option
- where: src/dnd/DragEngine/accept/check.ts:303 (copyPolicyData)
- scenario: Supply strategy options containing a plain object selected and a Map keyed by that same object. An accept policy calling options.rules.get(options.selected) gets undefined because the map keeps the original key while selected is copied. Mutating a plain object obtained from the copied map's keys also mutates the original key.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/check.ts
- size: line
- cause: map keys bypass memoized copying
- confidence: sure

## The release can commit an intent the active resolver has withdrawn
- where: src/dnd/DragEngine/engine.ts:602 (commitDrop)
- scenario: A drop at a new point publishes an accepted split during release sampling. A drag-state subscriber updates the UI state read by the same registered resolver, so that point now resolves to reject. The registration and resolver identities remain equal and the pointer still hits the same target ID. Commit uses the old split and wraps the pane despite the current refusal.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: release checks resolver identity and target ID without comparing the fresh intent
- confidence: sure

## A retained collapse handle can return the current drag's verdicts
- where: src/dnd/DragEngine/engine.ts:348 (tryBegin)
- scenario: A host retains the CollapseDrag it passed to ContainerHost.setDrag, ends that drag, then starts another. If the old handle's accepts is called while the new drag is in a store operation, it consults the shared kept verdicts before consulting its own source and can return the new source's answer for a target with a kind filter. A retained handle queried outside a transaction also shares the current drag's settlement, despite describing a different source.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/verdicts.ts
- size: function
- cause: verdict ledger reused across collapse handles
- confidence: sure

## The controller lives on the core side of the DOM adapter boundary
- where: src/dnd/DragController.ts:74 (rectOf)
- scenario: The public DragController registration and hover path calls getBoundingClientRect, reads computed styles, and writes target attributes from src/dnd/DragController.ts. A DOM-free consumer can feed geometry into DragEngine, but the controller's DOM access remains outside the allowed React and *-dom.ts adapter files.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/index.ts
- size: design
- cause: DOM host implemented in a core file
- confidence: sure

## A stacked-tab tear subtracts header bars that the host filtered out
- where: src/dnd/DragEngine/commit/tear.ts:95 (tearSizeReader)
- scenario: Mount a tear-enabled stack with tabs: 'stacked', tabSize: 24, and three visible store children, with the host's includeChild filtering out one. The host lays out a 48 px tab band. Tearing the active tab without tearSize reruns layout with all three children, subtracts 72 px, and floats the tab 24 px shorter than its body.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: tear recomputes the body from unfiltered store children
- confidence: sure

## Keyboard reparent admission loses the promoted sibling's natural size
- where: src/dnd/DragEngine/accept/check.ts:146 (reparentChecks)
- scenario: Move a pane from a two-child auto-unsplitting group into its grandparent. The other child is content-sized and is promoted alongside the arriving pane. The pointer path records where the promoted child was measured, while keyboard admission asks only the grandparent, where it has never been mounted. A destination policy using the promoted child's natural width can therefore accept a pointer insert and refuse the equivalent keyboard move.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/site.ts
- size: function
- cause: keyboard site lacks the departure promotion's measurement source
- confidence: sure

## Moving the pointer can leave a collapse verdict tied to the previous target's intent
- where: src/dnd/DragEngine/engine.ts:427 (sample)
- scenario: Hover a drawer whose resolver rejects the pointer's position and let a collapse policy query drag.accepts for that drawer, keeping false. Move directly from it to the enclosing container with no intervening store mutation. During the enclosing container's acceptance trial a collapse policy asks if the drawer would accept the pane. The kept false is considered current although the drawer is no longer the sampled target and acceptsDuringDrag would now try its generic insert. A capacity check on the enclosing container can use the drawer's stale collapsed extent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/verdicts.ts
- size: function
- cause: pointer intent changes leave verdict generations current
- confidence: likely

## A control registered during release validation can be bypassed
- where: src/dnd/DragEngine/commit/apply.ts:39 (applyDrop)
- scenario: A headless host resolves target bounds from its current layout and lazily registers the destination's order owner when that layout becomes available during the final hit test. With a queued scheduler, registration queues another sample but leaves the current offer live. applyDrop already chose the uncontrolled branch, and the ready check accepts an ordinary insert with a controlled destination, so write moves the pane directly without giving the new owner the proposed order.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/apply.ts, src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: control routing chosen before host callbacks in the ready check
- confidence: likely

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
