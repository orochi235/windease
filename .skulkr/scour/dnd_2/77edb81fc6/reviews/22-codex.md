## Insertion-index core module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: A host asks the child-rect helper for the children of a container. The core module queries DOM descendants, reads their attributes and parents, and measures them via getBoundingClientRect. The measurements belong in a DOM adapter, with the core calculation receiving plain bounds.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: DOM harvesting shares the core arithmetic module
- confidence: sure

## Controlled destination proposals can move a pinned arrival to a different slot
- where: src/dnd/controlledOrder.ts:103 (commitControlled)
- scenario: Destination order is [group, A, B, C], with no destination pins. The only child S of the auto-pruning group is pinned at 0 in that group. Drop S at destination index 2. Both paths first produce [group, A, S, B, C]. The store rebases the carried pin to 2 before pruning group, so S holds slot 2 in [A, B, S, C]. The controlled proposal reads S's old pin of 0 when simulating the prune and passes [S, A, B, C] to the host.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pin projection uses the departing parent's slot after insertion
- confidence: sure

## An inner target can lose its own split to an enclosing split after a resolver override
- where: src/dnd/DragEngine/targets.ts:80 (hitTargetAt)
- scenario: A stack's built-in registration cedes over its body because its own resolver returns an insert there. A later useDropTarget registration on that same stack supplies a custom split over the body. Hover where the enclosing strip also offers a split. The effective inner resolver now offers a split, yet the inherited cedes callback still consults the original resolver and hitTargetAt gives the point to the outer split. The inner split should keep the claim.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handoff trusts a cession callback tied to a superseded resolver
- confidence: sure

## A split can commit before an observer invalidates its inner wrapper
- where: src/dnd/structuralDrop.ts:155 (wrapInPlace)
- scenario: A host uses the synchronous node.registered event to remove an unwanted empty group. When the drop.wrap group registers, the host unregisters it. This registration runs after splitInto's structural guard has ended. showNode then has no wrapper to show, and the already committed split remains with the incoming pane bare even though drop.wrap required a wrapper.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: inner wrapper is registered outside the split's structural guard
- confidence: sure

## A deleted seam anchor can send the drop across hidden siblings
- where: src/dnd/seamIndex.ts:40 (orderIndexOfVisibleSeam)
- scenario: A throttled container still shows visible children [A, B, C] while its truth order is [A, H, C], with H hidden and B just removed. A drop immediately before the still-drawn B scans forward to C and lands after H. The seam translator's documented fallback for a missing anchor is immediately after the prior surviving anchor A, which would place the insertion before H when H is shown again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: forward search takes precedence over the previous-anchor fallback
- confidence: sure

## A short child in a centered CSS grid can turn row drops into column drops
- where: src/dnd/insertionIndex.ts:74 (axisFromRects)
- scenario: A row-major flow grid has two 100px columns and center-aligns a 20px-high card in the second column beside a 300px-high card in the first. The two top-left points differ by 100px horizontally and 140px vertically even though the cards occupy the same row. The helper returns y and the flow drop resolver treats the columns as separate tracks, using vertical midpoints for a horizontal insertion and offering horizontal splits where the row should offer vertical ones.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: axis inference compares top-left offsets without checking shared tracks
- confidence: sure

## Midpoint insertion accepts bounds from the wrong axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A headless host that already has a row's left and right bounds can pass them to the exported helper with axis y after switching its layout mode. This call typechecks, but missing top and bottom fields make all midpoint comparisons false and every cursor resolves to append. The bounds and axis should be coupled in the signature so callers must provide the corresponding measurements.
- evidence: read
- severity: low
- fix: src/dnd/dropIntent.ts
- size: design
- cause: the bounds union and axis parameter are independent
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

<!-- done: 7 findings, files read: 14 -->
