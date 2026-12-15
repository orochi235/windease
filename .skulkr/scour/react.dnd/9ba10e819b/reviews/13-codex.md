## The default ghost never changes the mouse cursor
- where: src/react/dnd/defaultDragOverlay.tsx:19 (defaultDragOverlay)
- scenario: Drag across an accepted and a rejected target with the default overlay. The chip changes color, but the ghost has pointer-events none, so neither its grabbing cursor nor its not-allowed cursor participates in hit-testing. The cursor still comes from the element under the ghost.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: cursor styled on a hit-test-transparent element
- confidence: sure

## A removed, replaced, or disabled drop target stays active until passive effects run
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: Change an enabled target to disabled or replace its element while dragging, then sample or drop from a host layout effect after the commit. The old registration is still installed until the passive effect, so the controller can accept a drop on a target that was just disabled or use a detached element's bounds instead of the replacement's.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registration lifetime trails the committed DOM and options
- confidence: sure

## A wrapped horizontal flex zone can resolve drops on the vertical axis
- where: src/react/dnd/useDropIntentTarget.ts:125 (flowAxis)
- scenario: With wrapping row flex and two cards wide enough to occupy separate rows at the same x, the measured delta is all y. The hook chooses y despite the flex row's horizontal main axis, so dropping to the left or right of a card compares vertical midpoints and cannot select the intended horizontal seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-track positions override the CSS main axis
- confidence: sure

## Single-card vertical flex tracks can insert on the wrong side
- where: src/react/dnd/useDropIntentTarget.ts:199 (flowDropIntent)
- scenario: In a flex row with writing-mode vertical-rl and direction rtl, the inline axis is y and runs bottom to top. Hover the top half of a lone destination card to insert after it. With no second card to infer direction, the code ignores rtl on y and inserts before. The fallback also keys row-reverse versus column-reverse off the physical axis, which is swapped in vertical writing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flex direction recovered from physical axes
- confidence: sure

## An unrendered pane becomes a drop obstacle once preview starts
- where: src/react/dnd/useDropIntentTarget.ts:316 (useDropIntentTarget)
- scenario: Give a strip Container three visible children but a ChromeMap that handles only two of their kinds. The first sample correctly measures the two rendered panes. Once an insert preview is displayed, the base-layout path adds every visible member to its reconstruction order, including the child with no chrome. The next sample or release can split or stack onto that invisible child or use its midpoint for insertion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: base reconstruction conflates placed children and rendered children
- confidence: sure

## A custom strip drop resolver scans panes in the wrong order after a raise
- where: src/react/dnd/useDropIntentTarget.ts:391 (useDropIntentTarget)
- scenario: Use the README's custom dropIntent example on a strip and raise its first child so the layout moves it to the end while its DOM wrapper stays first. The default resolver sorts the measured panes into main-axis order. The custom resolver receives the old DOM order, so resolveDropIntent can stop at the moved child's midpoint before considering the pane actually under the pointer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layout ordering only applied to built-in resolver
- confidence: sure

## A held touch starts a drag without resolving the target at the finger
- where: src/react/dnd/pointerDrag.ts:274 (trackPress)
- scenario: Hold a tab still over its own drop target until the hold timer activates. tryBegin publishes a cursor with null hover, and the timer claims the touch but never queues a hit-test. The target, rejection state, preview, and edge scrolling stay inactive until another movement even though the drag is already active at a known point. A threshold-zero mouse press has the same gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial sampling only runs from pointermove
- confidence: sure

## Replacing a drag with another for the same node leaves the old pointer in control
- where: src/react/dnd/pointerDrag.ts:160 (trackPress)
- scenario: Use a controller subscriber to restart a drag on cancellation, as supported by the engine's reentrant replacement path, but restart the same node ID. A subscriber registered before the pointer tracker starts the replacement during the null notification. The old tracker sees only the replacement's non-null notification, treats the matching node ID as ownership, and its next move or release updates or drops the replacement session.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: pointer ownership keyed by node ID instead of drag session
- confidence: sure

## A pending hold suppresses unrelated context menus throughout the window
- where: src/react/dnd/pointerDrag.ts:285 (trackPress)
- scenario: On a touchscreen laptop, keep one finger still on a hold-to-drag tab and right-click another editor area with the mouse. The window-wide contextmenu listener prevents the editor's ordinary menu even before the hold starts a drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gesture suppression has no target or pointer scope
- confidence: sure

## A pending explicit grip can start dragging a node that moved to another parent
- where: src/react/dnd/useDragHandle.ts:109 (useDragHandle)
- scenario: Keep a toolbar DragHandle mounted by node ID, press it, and let an incoming app update move that node before crossing the threshold or completing the touch hold. The hook's pending press survives the parent change and tryBegin grabs the node from its new parent. Reorder sources explicitly revalidate the initiating parent and visibility.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press omits source placement revalidation
- confidence: likely

## Presses in an inherited contenteditable can start pane reorder
- where: src/react/dnd/useReorderSources.ts:118 (isReorderGrip)
- scenario: Render a reorder-enabled pane inside a rich-text editing surface whose contenteditable attribute is on an ancestor outside the pane wrapper. A drag to select the pane's editable text starts pane reorder because within rejects the matching editing host outside the wrapper. Conversely, a contenteditable=false island inside an editable wrapper still matches the outer editable ancestor and loses its reorder gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selector tests ancestry instead of effective editability
- confidence: sure

## Stack selection reports an existing tab when layout shows an incoming tab
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Drag a pane from another container into the first insertion seam of a stack with no explicit activeId, with its tab model rendered in the stack overlay. The preview stack layout selects the incoming pane as its first item, but tabs comes from current membership so placedTab cannot see the incoming pane. The old first tab remains selected in the model while its body is withheld by preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview selection searched only among committed tab IDs
- confidence: sure

## A drop target ref changed by a child-only commit never rebinds
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: A component calls useDropTarget with a ref forwarded to a child that uses local state to switch its root from a div to a section. The child updates the stable ref, but the component owning the hook does not render. The registration keeps measuring the disconnected div until an unrelated render of the hook owner.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: object ref changes observed only on hook owner renders
- confidence: sure

## Imperative drags in another document portal the ghost to the wrong body
- where: src/react/dnd/DragProvider.tsx:149 (DragOverlayPortal)
- scenario: Start a drag with the public controller's tryBegin method from a grip in a same-origin iframe portal, passing that iframe's targetWindow and client coordinates. The controller scopes hit-testing to the iframe, but documentForDrag only records starts that went through trackPress. The ghost falls back to the outer document and interprets the iframe coordinates there.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/react/dnd/pointerDrag.ts
- size: function
- cause: overlay document and controller document have independent sources
- confidence: sure

## The concepts guide's positional drop acceptance argument is ignored
- where: src/react/dnd/useDropTarget.ts:76 (useDropTarget)
- scenario: Follow docs/concepts.md's useDropTarget(id, ref, canAccept?) signature and pass a callback to refuse a drop. TypeScript rejects the call, and a JavaScript consumer sees no policy installed because the hook reads acceptPolicy from an options object. README.md already uses the object signature.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: concepts guide retained the old hook signature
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

<!-- done: 14 findings, files read: 12 -->
