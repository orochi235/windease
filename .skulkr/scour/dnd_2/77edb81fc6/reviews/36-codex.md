## Mutating a configured kinds list leaves drag acceptance stuck on its first contents

- where: src/dnd/acceptsConfig.ts:9 (permitsKind)
- scenario: Use the README's accepts.kinds configuration with a mutable string array. After the first drag samples the target, change the array from ['panel'] to ['tool'] and pass it through updateContainerConfig again. The store saves the updated config, but the target continues to accept panels and refuse tools because the array identity still maps to the original Set.
- evidence: read
- severity: medium
- size: function
- cause: identity cache over mutable configuration
- confidence: sure

## Insertion-index module performs DOM reads outside an adapter

- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: The React drop resolver measures its children through childElementsForContainer and consumers can call childRectsForContainer for the same task. Both functions live in the core insertion-index module, where querySelectorAll, closest and getBoundingClientRect cross the DOM boundary specified for this audit.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts, src/react/index.ts
- size: design
- cause: DOM collection and measurement colocated with midpoint arithmetic
- confidence: sure

## Paint-order helper performs browser hit-testing outside a DOM adapter

- where: src/dnd/paint-stack.ts:12 (topmostAt)
- scenario: Drag across two overlapping drop targets at equal depth. The controller invokes topmostAt, which reads browser root and paint-stack state from a module outside the prescribed DOM adapter boundary.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/dnd/paint-stack.test.ts
- size: design
- cause: browser hit-testing in a core module
- confidence: sure

## Drop target paint order fails across shadow roots

- where: src/dnd/paint-stack.ts:28 (topmostAt)
- scenario: An app mounts two overlapping drop surfaces at equal depth, each inside its own web component shadow root. With two roots topmostAt hit-tests the document, whose hits represent the shadow hosts. Walking upward from those hosts cannot find the registered elements inside either root, so the earlier registration can claim the drop even when the other surface is painted on top.
- evidence: read
- severity: medium
- size: function
- cause: document hit-testing without resolving shadow descendants
- confidence: sure

## A controlled insertion can propose an order for a destination that would dissolve

- where: src/dnd/controlledOrder.ts:127 (commitControlled)
- scenario: An uncontrolled root contains a controlled autoUnsplit strip T, whose only child is an autoPrune group G holding panel P. Drag P from G onto T. Removing G makes T unsplit and promotes P into the root in an uncontrolled move. With T controlled, the callback instead receives [P] for T and the change still names T as the destination. There is no callback that describes the actual assignment into the root. The drop should be refused unless the host can receive the resulting ownership change.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: destination dissolution projected only as an ancestor control check
- confidence: sure

## Split-drop docking can use the old float hook after the ID factory changes the source strategy

- where: src/dnd/structuralDrop.ts:137 (dropSplit)
- scenario: Split-drop a floating panel into a tear-enabled stack wrapper. A custom makeStackId callback switches the source container from one float-capable strategy to another while allocating that wrapper ID. The second admission check sees the new strategy, but prepareDock still takes the strategy captured before the callback. Its release hook can receive the new strategy's state, and its metadata cleanup uses the old strategy's keys. Capture the docking plan after the last callback and admission check, or refuse the changed source strategy before applying it.
- evidence: read
- severity: low
- size: function
- cause: docking strategy captured before the wrapper ID callback
- confidence: sure

## Insertion hover counts a visible group whose promoted survivor is hidden

- where: src/dnd/DragEngine/tree.ts:156 (landingPreviewFor)
- scenario: A strip holds visible group G followed by pane A. G auto-unsplits and contains the dragged visible panel P and one hidden panel H. Drop P on the seam between G and A. The hover advertises visible index 1 because departure reports a replacement for G and the preview checks only removed IDs. The commit promotes H into G's slot, so P lands at visible index 0, immediately before A.
- evidence: read
- severity: medium
- fix: src/dnd/seamIndex.ts
- size: function
- cause: departure replacement omitted from visible seam calculation
- confidence: sure

## Zero-area headless targets claim a line or point

- where: src/dnd/DragEngine/targets.ts:105 (contains)
- scenario: A headless host forwards a nested strip pane's bounds after its width has been dragged to zero. With no collapse policy, a cursor at that x coordinate and anywhere along its height hits the pane and its greater depth steals the drop from the visible parent. Zero-area targets should have no hit, as in the DOM controller's target-bounds adapter.
- evidence: read
- severity: low
- size: line
- cause: inclusive rectangle test accepts zero extents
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
