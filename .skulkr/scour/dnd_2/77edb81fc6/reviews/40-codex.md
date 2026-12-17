## Insertion helpers perform DOM reads in the core module
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer, childRectsForContainer)
- scenario: Rendering drop targets or flow focus geometry runs selector, attribute, ancestry and bounding-box reads in the same core module used by the pure drop-intent resolver. These reads belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM harvesting colocated with pure seam arithmetic
- confidence: sure

## Paint-order hit testing reads the browser from outside a DOM adapter
- where: src/dnd/paint-stack.ts:14 (topmostAt)
- scenario: When two overlapping targets share a depth, the controller's tie-break reads browser roots and calls elementsFromPoint in src/dnd/paint-stack.ts. The repository requires that this browser-dependent implementation live in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/paint-stack-dom.ts, src/dnd/DragController.ts, src/dnd/paint-stack.test.ts
- size: function
- cause: browser hit-testing module sits outside adapter boundary
- confidence: sure

## Floating windows in a composite stack are treated as tearable tabs
- where: src/dnd/DragEngine/tree.ts:65 (tearStrategyFor)
- scenario: Use floatingStrategy(stackStrategy) with inner tear enabled, place a child in its floating layer, and drag that child over the parent's floating ancestor. The composite's stack selection excludes the floating child, but the configured inner tear alone puts the hover on the tab-tear path, which can resize and refloat a window that was never a tab.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: line
- cause: missing stack membership check
- confidence: sure

## A source-only controlled drop can propose an order for a destination the drop dissolves
- where: src/dnd/controlledOrder.ts:49 (controlsDeparture)
- scenario: An uncontrolled autoUnsplit group contains only an autoPrune group whose sole child is the dragged pane. Control only the inner group's child order and drop the pane directly onto the outer group. The trial removes both groups and promotes the pane into the grandparent. The guard permits the drop, and commitControlled tells the source owner to empty its group and reports the pane under the vanished destination. Refuse this drop or describe the actual promotion in the controlled change.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: dissolving destination guard checks destination control only
- confidence: sure

## A hand-set preview retains every distinct split configuration until reset
- where: src/dnd/hand-preview.ts:85 (tryHandPreview)
- scenario: A headless host continuously updates a split preview's gap or padding while the user tunes the prospective group, calling layout after each update and leaving the store untouched. Each configuration keeps a separate trial reader and projected tree in DropTrials. The host keeps that cache while the preview remains set, so long-running previews can grow without a bound.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/outcomes.ts, src/container-host/compute.ts
- size: function
- cause: version-scoped cache has no entry bound
- confidence: sure

## Split-drop wrappers discard content sizing
- where: src/dnd/structuralDrop.ts:60 (splitWrapperHints)
- scenario: Split-drop a pane with hints.sizing.w set to 'content' into a strip that wraps arrivals in a stack. The strip sizes the new wrapper, and the wrapper receives no content-sizing hint. It therefore uses ordinary strip sizing instead of asking for the pane's measured width, despite the wrapper inheriting the pane's size hints.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: line
- cause: wrapper hint whitelist omits sizing
- confidence: likely

## Headless stack drops can wrap a tab that already belongs to a stack
- where: src/dnd/DragEngine/tree.ts:129 (wraps)
- scenario: Supply floatingStrategy(stackStrategy) under a custom ID in DragEngine.getStrategy, as in the wrapped tear fixture, without an attached ContainerHost. Resolve a stack intent onto a tiled tab in that container. dropStackSelection sees the inner stack via the engine registry, but wraps uses stackIncludes without that registry, so the engine plans a new nested stack instead of adding the incoming tab to the existing stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/plan.ts, src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: design
- cause: stack detection uses different strategy registries
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 7 findings, files read: 18 -->
