## The core insertion-index module reads DOM elements
- where: src/dnd/insertionIndex.ts:39 (childRectsForContainer)
- scenario: The standard Container drop registration measures its children by calling this helper, which queries elements, reads attributes and calls getBoundingClientRect inside the core module. Measurement belongs in a DOM adapter that feeds plain bounds into the core.
- evidence: read
- severity: low
- size: function
- cause: DOM measurement lives alongside core seam arithmetic
- confidence: sure

## Controlled cross-parent drops shift surviving pinned children out of their slots
- where: src/dnd/controlledOrder.ts:48 (commitControlled)
- scenario: Start with a controlled source ordered [A, B, P, C], with P pinned at index 2. Drag A to another parent. The source callback receives [B, P, C]. The equivalent store move settles the source as [B, C, P], preserving P's held slot, which still exists.
- evidence: read
- severity: medium
- size: function
- cause: the source order filters out the moved child without applying removal pin settlement
- confidence: sure

## A stacked target registration can retain split routing after replacing its resolver
- where: src/dnd/DragEngine/targets.ts:17 (mergedTarget)
- scenario: An inner stack initially registers splits: true and a split resolver. A host overlays the same ID with getInsertionIndex and a cedes callback that returns true over the body. The merged target keeps the old splits flag, so hitTargetAt ignores the new cedes callback and keeps the drop inside even at a point where the enclosing target offers a split.
- evidence: read
- severity: low
- size: function
- cause: resolver replacement leaves its routing metadata behind
- confidence: likely

## An inline frame callback can overwrite the handle for its deferred successor
- where: src/dnd/DragEngine/samples.ts:61 (SampleQueue.request)
- scenario: A scheduler delivers idle requests inline and defers requests made during delivery. A hover subscriber queues a new point during the inline callback. The nested request saves the deferred handle, then the original request overwrites it with its completed handle. Cancel and start a new drag before that frame. The old callback remains live and can drain the new drag's point before its own scheduled callback.
- evidence: read
- severity: low
- size: function
- cause: scheduled flag identifies no particular request
- confidence: sure

## The documented splitConfig axis override is ignored
- where: src/dnd/DragEngine/types.ts:147 (DragEngineOptions)
- scenario: A headless host sets splitConfig to { axis: 'x' } to override the split's default axis as the option comment describes, and its drop resolver returns a vertical split. dropSplit passes the config through, but store.splitInto writes the intent axis last, leaving the committed group on y. The option contract should reflect that the intent fixes the axis, or the configured override must reach the commit and preview.
- evidence: read
- severity: low
- size: line
- cause: option documentation reverses axis precedence
- confidence: sure

## Wrapped flow layouts resolve second-row drops against the first row
- where: src/dnd/insertionIndex.ts:64 (axisFromRects)
- scenario: A horizontal CSS flow zone wraps four equal cards into two rows of two. Drag a card from another zone to the left half of the first card in row two. The default resolver infers x from the first two children and scans all midpoints by x alone, so it inserts before the first card in row one. The row under the pointer should determine which pair of seams participates in the midpoint scan.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts, src/dnd/dropIntent.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: axis inference discards the cross-axis coordinate for wrapped layouts
- confidence: sure

## Tear and dock rules still apply after a stack changes strategy
- where: src/dnd/DragEngine/tree.ts:35 (tearStrategyFor), src/dnd/DragEngine/tree.ts:50 (dockingFromFor)
- scenario: Change a stack configured with tear: 'float' into a strip via store.setStrategy. That API keeps its config. Drag a strip child onto its floating ancestor and it is still classified as a torn tab. Drag a floating pane into the strip and it is treated as a docking drop that can clear its floating placement and restore its old size. The documented tear and dock behavior applies to stacks.
- evidence: read
- severity: medium
- size: function
- cause: the helpers check the tear config key without checking the stack strategy
- confidence: sure

## Auto-scroll stops when the cursor overshoots the registered target
- where: src/dnd/DragEngine/targets.ts:68 (hitTargetAt)
- scenario: Drag toward the bottom of a scrolling Container whose frame is its drop bounds, then move one pixel beyond that edge while holding the drag. With no target hit the engine skips auto-scroll and stops its frame loop. The documented ramp keeps its maximum rate beyond the edge so the user can continue scrolling there.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/engine.ts
- size: function
- cause: scroll eligibility depends on an in-bounds drop hit
- confidence: sure

## A structural drop can target a window covered by another window
- where: src/dnd/dropIntent.ts:59 (resolveDropIntent)
- scenario: Enable stackOnDrop on a desktop Container. Arrange two overlapping windows and drop a third pane at a point in the centre bands of both. The earlier child wins the first-match search even when the later window is drawn above it. The drop stacks onto the covered window instead of the visible window under the pointer.
- evidence: read
- severity: medium
- fix: src/dnd/dropIntent.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: structural hit-testing uses rectangle enumeration order as paint order
- confidence: sure

## Wrapping a split-dropped pane changes the size constraints from the live preview
- where: src/dnd/structuralDrop.ts:69 (dropSplit)
- scenario: Split a pane with a 240px minimum along the split axis into a 400px slot with drop.wrap set to a stack. The live preview lays out the pane itself and assigns it at least 240px. The committed strip lays out the new wrapper, which has no corresponding hint, and can give it half the slot. The prospective split should size the same pair of items as the committed split.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/container-host/compute.ts, src/layout/split-preview.ts
- size: design
- cause: the preview models the source pane while commit substitutes a new container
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
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 10 findings, files read: 14 -->
