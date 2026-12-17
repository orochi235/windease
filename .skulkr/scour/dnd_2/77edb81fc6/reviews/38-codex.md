## Child geometry harvesting reads the DOM from a core module
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer, childRectsForContainer)
- scenario: The React drop resolver measures an ordinary container through these functions. The core module queries descendants and reads their bounding rectangles, crossing the required DOM adapter boundary for the insertion index.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx
- size: function
- cause: DOM harvesting lives with pure index arithmetic
- confidence: sure

## Paint-stack hit testing reads the DOM from a core module
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: Dragging over overlapping browser targets at equal depth calls this core module, which walks DOM ancestry and queries document or shadow-root hit testing. Those reads belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/paint-stack-dom.ts, src/dnd/DragController.ts, src/dnd/paint-stack.test.ts
- size: function
- cause: DOM hit testing lives outside the adapter boundary
- confidence: sure

## Splitting can commit docking metadata from before the wrapper ID callback
- where: src/dnd/structuralDrop.ts:118 (dropSplit)
- scenario: Split a floated panel into a container whose drop.wrap creates a stack with tear enabled. In the makeStackId callback for the inner wrapper, update the target's wrap config to turn tear off while retaining the stack wrapper. The code re-reads the new wrapper and admission evaluates the new config, yet dropSplit still uses the previously captured floating strategy to release the source and restore its old size. Reversing the config change admits a dock and then skips its placement and state cleanup.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/dnd/structuralDrop.ts
- size: function
- cause: docking strategy captured before host callback
- confidence: sure

## Tearing and docking ignore tear mode on a wrapped stack
- where: src/dnd/DragEngine/tree.ts:57 (tearStrategyFor), src/dnd/DragEngine/tree.ts:79 (dockingFromFor)
- scenario: Use a floating ancestor around a stack wrapped by a strategy with nested inner options, such as floatingStrategy(stackStrategy) with inner.tear set to float on the stack container. Stack recognition unwraps the strategy, then the drag checks tear on the outer config. A tab never tears into the floating ancestor, and a floating pane dropped back into that stack keeps its float placement and size record. The effective stack options should control both operations.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: strategy unwrapping and config lookup use different paths
- confidence: sure

## Paint ties skip targets inside a closed shadow root when another target uses the document
- where: src/dnd/paint-stack.ts:43 (topmostAt)
- scenario: Register equally deep overlapping targets, one inside a web component's closed shadow root and one behind it in light DOM. The host can supply the inside target's element and the function discovers its root, but document hit testing returns the shadow host and host.shadowRoot is null. The lower light-DOM target wins even though the front target was registered with its actual element.
- evidence: read
- severity: low
- fix: src/dnd/paint-stack.ts
- size: function
- cause: discovered shadow roots are only looked up through the open-root accessor
- confidence: sure

## A settled controlled order gives the README's moveNode example the wrong insertion index after pruning
- where: src/dnd/controlledOrder.ts:131 (commitControlled)
- scenario: A destination's children are [G, A, B], where G is an auto-pruning group containing only X and G's child order is controlled. Drag X to the seam before B. The callback receives toOrder [A, X, B] after projecting G's removal. The README applies that proposal with moveNode(X, destination, toOrder.indexOf(X)), passing 1 against the current order [G, A, B]. The store inserts X before A and then prunes G, leaving [X, A, B]. The host needs the pre-prune insertion index as well as the settled proposal.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts, README.md
- size: design
- cause: post-prune proposal is used as a pre-prune index
- confidence: sure

## A throwing controlled order callback leaves its store writes committed
- where: src/dnd/controlledOrder.ts:143 (commitControlled)
- scenario: A controlled order callback follows the README's imperative example and calls store.moveNode before updating the host's order model. If that update throws, the move and its events have already committed, and the source callback in finally still runs. The Transactions contract says store writes from controlled order callbacks belong to the enclosing operation and should roll back on failure.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: controlled callback dispatch runs outside a store transaction
- confidence: sure

## An accept policy can mutate live configuration through its readonly options
- where: src/dnd/DragEngine/types.ts:71 (AcceptContext.options)
- scenario: A custom strategy has an array-valued priority option. Its accept policy narrows options.priority with Array.isArray and calls sort to compare priorities. This typechecks, and checkTargetPolicy passes the live container config, so the sort silently rewrites store state during hover. The policy guard only intercepts store operations, which leaves the mutation without an event or rollback entry.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: shallow readonly policy surface aliases live store data
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 8 findings, files read: 16 -->
