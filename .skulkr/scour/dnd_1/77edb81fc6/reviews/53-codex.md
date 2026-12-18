## An insert that dissolves its destination bypasses the destination strategy's veto
- where: src/dnd/DragEngine/accept/check.ts:239 (admitsTarget)
- scenario: Put the dragged pane in an auto-pruning group that is the only child of an auto-unsplitting drop target. An insert into the target prunes the empty group and promotes the pane. If the target's strategy has canAccept returning false, the same insert still arms and commits because the post-drop strategy lookup sees a missing target. The destination's strategy refusal should be honored alongside its config and registration policy.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: strategy lookup uses only the post-drop node
- confidence: sure

## The drag controller skips an explicit viewport clip for positioned targets
- where: src/dnd/DragController.ts:170 (targetBounds)
- scenario: Register an absolutely positioned board inside a static overflow scroller with scrollEl set to that scroller, and place its containing block outside the scroller. The positioned-descendant shortcut skips the scroller before checking whether it was explicitly registered. The target can claim points outside the scroller viewport even though the scrollEl contract says a scroller containing the target clips its hit bounds.
- evidence: read
- severity: medium
- size: line
- cause: explicit clip checked after the CSS escape shortcut
- confidence: sure

## A collapse verdict survives the change from a resolved drop to a plain insert
- where: src/dnd/DragEngine/engine.ts:348 (tryBegin)
- scenario: An empty grid Y accepts an ordinary insert but rejects a particular cell drop. A host asks drag.accepts(Y) while the pointer offers that cell, which keeps false. Move the pointer to X, whose admission depends on whether its empty child Y opens under collapse({ dragTo: 100 }). The trial of X reads the kept cell refusal even though acceptsDuringDrag would now ask about an ordinary insert into Y. With no store or registration change, the kept answer is considered current and the trial never refreshes it.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/verdicts.ts
- size: function
- cause: kept acceptance is keyed by target without the active offer
- confidence: sure

## The verdict cache retains unregistered targets until the drag ends
- where: src/dnd/DragEngine/accept/verdicts.ts:36 (AcceptVerdicts.answer)
- scenario: Drag across a virtualized workspace whose collapsed drop targets mount and unmount as it scrolls. Each new target that layout asks drag.accepts about adds its ID to the kept map. Registration disposal advances the generation while keeping every old entry, so one long drag can retain IDs for all previously visited windows even when only a viewport's worth are registered.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: generation invalidation never evicts removed target IDs
- confidence: sure

## Acceptance scans hidden grandchildren on the pointer-move path
- where: src/dnd/DragEngine/accept/check.ts:178 (itemsIn)
- scenario: Drop a pane into a board with one collapsed child container holding hundreds of hidden panes. With a collapse policy and a destination canAccept hook, each new insertion plan calls resolveLiveCollapse for that one incumbent. Its emptiness check has to read every hidden grandchild before calling canAccept with only the incumbent and arrival. Admission should stay linear in those destination items as the hidden subtree grows.
- evidence: read
- severity: medium
- fix: src/collapse.ts
- size: design
- cause: collapse emptiness scans child order on each admission projection
- confidence: sure

## Keyboard reparenting loses the measured size of an auto-unsplit survivor
- where: src/dnd/DragEngine/accept/check.ts:130 (reparentChecks)
- scenario: Move a pane out of a two-child auto-unsplitting group into that group's parent. The remaining content-sized pane is promoted alongside the arrival, and the destination's strategy checks its measured width. Pointer admission records the old group as the measurement source. Keyboard admission omits that information, so it asks the destination for a measurement the destination has never taken and can refuse the same move.
- evidence: read
- severity: medium
- size: function
- cause: keyboard drop site omits the projected promotion
- confidence: sure

## A saved drag's acceptance lookup can return the next drag's verdict
- where: src/dnd/DragEngine/engine.ts:349 (tryBegin)
- scenario: Save the collapse drag for a panel whose kind an empty drawer accepts, cancel it, and start dragging a tool whose kind the drawer rejects. Query the new drag about the drawer to keep false, then query the saved panel drag from a store transaction. The in-operation path returns the new drag's kept false before calling the saved drag's checker, even though the saved drag still identifies the panel.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/verdicts.ts
- size: function
- cause: ended and active sessions share the in-operation verdict lookup
- confidence: sure

## Policy option copying breaks lookups with keys found elsewhere in the same options
- where: src/dnd/DragEngine/accept/check.ts:303 (copyPolicyData)
- scenario: Put a category object in options.activeCategory and use the same object as a key in options.categories, a Map of category rules. A policy reading categories.get(activeCategory) sees undefined and refuses the drop. The Map keeps its original key while the activeCategory property is cloned. A read-only lookup through the policy snapshot should give the same rule as the equivalent strategy lookup.
- evidence: read
- severity: low
- size: function
- cause: the copy preserves object map keys without preserving their aliases
- confidence: sure

## Auto-scroll continues inside a tab the stack has stopped showing
- where: src/dnd/DragEngine/engine.ts:470 (autoScroll)
- scenario: In a headless stack, drag near the edge of a scrolling container inside the active tab, then cross the edge so the engine continues scrolling its previous target. Switch activeId while the pointer stays there and leave the host's geometry registrations mounted. Hit testing stops offering the inactive branch, but auto-scroll checks only lifecycle visibility and keeps calling the inactive container's scroll callback on queued frames.
- evidence: read
- severity: medium
- size: line
- cause: scroll continuation omits strategy-based branch visibility
- confidence: sure

## The hover trial can arm a redirected drop after its wrapper ID callback locks the hovered container
- where: src/dnd/DragEngine/accept/trial.ts:105 (trialFor)
- scenario: An outer surface requests a split onto a child of a nested container. Its makeSplitId callback sets lock.accept on the outer surface while returning the new wrapper ID. The pre-drop check already passed, the trial writes into the unlocked nested container, and post-drop admission does not recheck the outer lock. The hover reports accepted until the next check, even though release against the same tree refuses it.
- evidence: read
- severity: low
- size: function
- cause: site checks precede a wrapper naming callback that can change the store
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

<!-- done: 10 findings, files read: 13 -->
