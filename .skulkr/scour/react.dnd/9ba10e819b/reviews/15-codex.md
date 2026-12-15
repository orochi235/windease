## A canceled mouse drag can leave its release listeners installed indefinitely
- where: src/react/dnd/pointerDrag.ts:70 (consumeReleaseClick)
- scenario: Start a mouse drag inside a same-origin iframe, press Escape while holding the button, then move into the parent document and release there. Cancellation releases document-element pointer capture before the release can occur. The iframe can retain focus throughout, so its window never receives blur, pointerup or pointercancel. The new release and pointerdown listeners remain attached to the iframe window until another matching press or blur.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: unbounded release wait after releasing capture
- confidence: likely

## A drop target stops following its ref when a descendant replaces the element
- where: src/react/dnd/useDropTarget.ts:33 (useDropRegistration)
- scenario: A component calls useDropTarget and passes its ref object to a child component that owns an expand/collapse toggle. The child swaps between a compact div and an expanded section and assigns the same ref to each. React updates ref.current, but only the child rendered, so the registration effect never runs. Hit-testing still measures the detached div and cannot drop onto the section.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: ref changes sampled only on a render of the hook owner
- confidence: sure

## A nested stack can hand a split to its ancestor despite a public override claiming it
- where: src/react/dnd/useDropIntentTarget.ts:275 (useDropIntentTarget)
- scenario: Nest a stack in a split-enabled Container and register a later useDropTarget layer on the stack with a getDropIntent that returns a split over its body. Over a point where the ancestor also offers a split, the earlier stack registration's inherited cedes calls its own resolver. That resolver returns an insert when the preset has splitting disabled, so the ancestor gets the split before the public resolver is consulted. The latest layer's split should win according to the layered registration contract.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/DragEngine/targets.ts
- size: function
- cause: handoff consults a registration-local resolver
- confidence: sure

## A reflected strip inserts on the wrong side of its children
- where: src/react/dnd/useDropIntentTarget.ts:400 (useDropIntentTarget)
- scenario: Render a horizontal strip with children A then B under CSS scaleX(-1), so B appears at the left and A at the right. Approaching the strip from the left past B's outer edge should append after B in store order. The resolver sorts screen x ascending, chooses seam zero before B, and visibleIndex translates that to an insertion before B. The pane appears on B's other side.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: screen-axis sort drops the sign of the layout axis
- confidence: sure

## A split on a reflected axis opens on the opposite side from the pointer
- where: src/react/dnd/useDropIntentTarget.ts:418 (useDropIntentTarget)
- scenario: With a horizontal strip inside a vertically reflected host, enable splitOnDrop and drop in the upper middle of a pane. The resolver reads the upper screen band as edge start. The vertical split puts the incoming pane in the first layout slot, which is the lower half on screen after the reflection. The upper screen band should request the second layout slot.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: screen edge passed through as a layout edge
- confidence: sure

## Removing a marked reorder grip during a press still lets it start a drag
- where: src/react/dnd/useReorderSources.ts:209 (useReorderSources)
- scenario: In a reorder: 'handle' pane, press a marked grip and then let a render remove the grip or its data-windease-handle attribute before crossing the threshold. The pane wrapper is still connected and the node still belongs to its parent, so the window's next pointermove starts a drag. The pending press should expire when its only eligible grip disappears.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: pending ownership checks the pane wrapper alone
- confidence: sure

## A stack preview reports the old tab as active while it lays out the incoming tab
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Use a stack with show: 'dropped' and a tab bar built with useStack in its overlay. Hover an accepted tab from another stack over the bar. The layout adapter previews the incoming tab as active and stackStrategy puts only that tab in placements. The hook searches placements only for current store children, so it misses the incoming placement and selects the old tab from config. The reported activeId should describe the previewed body, as it does for a preview that reorders existing tabs.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: preview active lookup restricted to published children
- confidence: sure

## A drop index still takes effect when a registered intent resolver declines to answer
- where: src/react/dnd/useDropTarget.ts:101 (useDropTarget)
- scenario: Reuse a legacy getInsertionIndex returning zero while migrating to getDropIntent for a target. Return undefined from the new resolver over blank space to get an ordinary append. The hook registers both answers, and candidateFor falls back to the old callback and inserts first. The README says the older callback is honored when no intent function is registered, and the hook says getDropIntent takes precedence.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropTarget.ts
- size: line
- cause: both insertion callbacks registered in the same layer
- confidence: sure

## Opening a preview can change a custom resolver's seam at a stationary pointer
- where: src/react/dnd/useDropIntentTarget.ts:331 (useDropIntentTarget)
- scenario: Use a grid Container with raise: 'click' and a custom dropIntent that calls visibleIndex(0) in a dedicated leading drop zone. Raise A so the DOM still lists A,B while the store lists B,A. The first sample maps the seam before DOM-first A. Once the accepted preview displaces the DOM, the fresh-base measurement enumerates published members B,A instead, so the same callback at the same point now maps the seam before B. Release can commit the second seam without a pointer move.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: custom resolver switches from DOM order to member order during preview
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 9 findings, files read: 12 -->
