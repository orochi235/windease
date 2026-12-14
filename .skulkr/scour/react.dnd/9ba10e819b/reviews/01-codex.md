## Zero-threshold drags let the release click activate controls
- where: src/react/dnd/pointerDrag.ts:149 (trackPress)
- scenario: Set dragThreshold={0} on a provider and put a clickable tab inside a handle. Starting the drag on pointerdown installs the controller's window release listener before trackPress installs its own. The controller drops first on pointerup, so trackPress sees an ended drag and skips swallowing the click. The tab's click handler can run after the drag.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: release handlers register in the opposite order for immediate starts
- confidence: sure

## Replacing the provider's controller leaves a stale ghost and an active old drag
- where: src/react/dnd/DragProvider.tsx:91 (DragProvider)
- scenario: Rerender a provider during a drag with a fresh inline stackConfig object. The provider replaces the controller and unsubscribes from the old one, but keeps its last drag state and never cancels it. The old controller still handles the release and the new provider keeps rendering the old ghost after release.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragProvider.tsx
- size: function
- cause: controller subscription cleanup leaves the session and cached state intact
- confidence: sure

## Touch-enabled handles can drag even when configured to leave every touch to scrolling
- where: src/react/dnd/useDragHandle.ts:60 (useDragHandle)
- scenario: Render the documented <DragHandle touchScroll> in a region with nothing to scroll. A finger traveling four pixels reaches trackPress and begins a drag when the browser keeps delivering pointer events. The component prop and concepts guide promise that true leaves touches to the page.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: line
- cause: touchScroll=true only affects styling
- confidence: sure

## The cursor ghost starts at the top-left corner for a stationary hold
- where: src/react/dnd/pointerDrag.ts:68 (begin)
- scenario: Hold a finger stationary on a touchScroll="hold" grip near the middle of the screen. When the hold starts the drag, the engine publishes cursor (0, 0) and the ghost stays there until another pointermove. The press position is already available and should seed the ghost.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: drag activation never samples the initiating position
- confidence: sure

## A structured metadata title can crash the default drag overlay
- where: src/react/dnd/defaultDragOverlay.tsx:62 (defaultDragOverlay)
- scenario: A caller stores title: { text: 'Inbox' } in the public free-form metadata bag. The accessible-name helper falls back, but the default ghost casts the object to string and passes it directly to React as a child, which throws when the user drags the node.
- evidence: read
- severity: low
- fix: src/react/dnd/defaultDragOverlay.tsx
- size: line
- cause: unchecked metadata cast
- confidence: sure

## The final release coordinates are ignored
- where: src/react/dnd/pointerDrag.ts:118 (onUp)
- scenario: A drag last samples inside the destination, then receives a pointerup just outside it before another move sample arrives. The drop flushes the last move and commits inside the destination even though the ending event gives the outside position.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: drop never samples the release point
- confidence: sure

## Escape leaves hold-drag's scroll and context-menu suppression active
- where: src/react/dnd/pointerDrag.ts:140 (trackPress)
- scenario: Begin a hold-to-drag on a touchscreen laptop, then press Escape with the finger held still. The controller clears the session, but trackPress keeps the global touch claim and contextmenu blocker until that pointer moves or releases. Other touches still cannot scroll during that interval.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: press cleanup is driven by pointer events only
- confidence: sure

## Release handlers can be stranded by a child stopping propagation
- where: src/react/dnd/pointerDrag.ts:152 (trackPress)
- scenario: Render a grip whose child handles pointerup and calls stopPropagation, as a composed control can do. With implicit touch capture the release goes back to that child. Both trackPress and the controller safety net listen on window in the bubble phase, so neither clears the active drag.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/dnd/DragController.ts
- size: function
- cause: window release listeners depend on descendant bubbling
- confidence: sure

## A locked inner drag handle can start its ancestor's drag
- where: src/react/dnd/useDragHandle.ts:62 (useDragHandle)
- scenario: Put a handle for a move-locked inner pane in the chrome wrapped by a movable outer pane's handle. Pressing the inner grip runs its no-op handler and bubbles to the outer handle, so moving the pointer unexpectedly drags the outer pane.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: no nested grip ownership check
- confidence: sure

## A pre-armed press can start after its provider unmounts
- where: src/react/dnd/pointerDrag.ts:151 (trackPress)
- scenario: Press a handle and dismiss the surrounding provider before reaching the threshold, such as by closing its modal with Escape. A later move of the still-held pointer can start a drag on the old controller if the node remains in the store. The old press remains registered on window because the function provides no teardown to its React owner.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts, src/react/dnd/DragProvider.tsx
- size: design
- cause: pending presses lack an owner-managed lifetime
- confidence: sure

## Rendering a drag-state consumer on the server throws
- where: src/react/dnd/useDragState.ts:12 (useDragState)
- scenario: Server-render a drag provider with an indicator that calls useDragState, as the stories do for client rendering. React requires a server snapshot for useSyncExternalStore and throws instead of rendering the idle state.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragState.ts
- size: line
- cause: missing server snapshot
- confidence: sure

## A custom intent cannot choose a drop in an empty container
- where: src/react/dnd/useDropIntentTarget.ts:133 (useDropIntentTarget)
- scenario: Give an empty grid a Container dropIntent that returns a cell based on the pointer. The callback receives no call and every drop resolves to insertion index zero. With any rendered child, the same callback owns the decision as documented.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: empty geometry short-circuits the custom resolver
- confidence: sure

## A split preview hit-tests against pre-scroll screen coordinates
- where: src/react/dnd/useDropIntentTarget.ts:126 (useDropIntentTarget)
- scenario: Hover a split edge in a scrolled container with a layout split preview, then let edge scrolling move that pane under the stationary pointer. Intent resolution continues using the old absolute DOMRects, so the preview can stay on the old pane or edge despite the pane moving away.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: undisplaced rectangles cache viewport coordinates
- confidence: sure

## A stable drop-target ref stays registered to an old element
- where: src/react/dnd/useDropTarget.ts:51 (useDropTarget)
- scenario: Attach a stable ref to a conditionally shown target, or replace its div with a section at a breakpoint while keeping the same node ID and options. The effect keys on ref identity and never registers the new element. The visible target cannot receive a drop.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: registration only observes the ref object
- confidence: sure

## Element-only split previews can also reflow a grid as an insertion
- where: src/react/dnd/useDropPreview.ts:75 (useDropPreview)
- scenario: Drag into a grid with splitOnDrop and splitPreview="element". An accepted split still emits a preview with insertId and no split bag, so ContainerHost invokes grid's insertion preview and moves grid cells while the shaded split is drawn. Committing wraps the onto-child in its slot instead of inserting a new grid sibling.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: function
- cause: structural hover falls through to the ordinary insertion preview
- confidence: sure

## Reorder setup blocks native drags even outside a marked grip
- where: src/react/dnd/useReorderSources.ts:110 (useReorderSources)
- scenario: Under reorder: 'handle', render a draggable link or an application drag source beside the marked grip. Pressing it is exempt from windease reordering, but its bubbling dragstart is still canceled by the wrapper and the native drag fails.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts, src/react/dnd/nativeDrag.ts
- size: function
- cause: native drag suppression ignores reorder source eligibility
- confidence: sure

## Hidden stack children can remain selected in the tab model
- where: src/react/dnd/useStack.ts:59 (useStack)
- scenario: Hide the first child of a stack without an explicit activeId. The first child remains in childOrder and useChildren, so useStack reports its tab active and uses it to look up the band. The strategy receives only visible children, shows the next one, and publishes no band channels for the hidden child.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: tab model includes children that layout filters out
- confidence: sure

## Zoomed stacks report a different active child from the one they show
- where: src/react/dnd/useStack.ts:59 (useStack)
- scenario: Configure a stack with activeId A and zoom B. The strategy shows B, but useStack reports A as the active tab even though StackModel.activeId promises the child the strategy is showing.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: tab selection ignores the zoom override
- confidence: sure

## A custom overlay is not positioned by the provider
- where: src/react/dnd/defaultDragOverlay.tsx:21 (DragOverlayRenderer)
- scenario: Follow the renderer documentation and return an unstyled <div> as the ghost, relying on the stated automatic positioning. The provider portals the element straight into the body, where it stays in normal document flow. Only the default renderer applies fixed positioning and the cursor coordinates.
- evidence: read
- severity: low
- fix: src/react/dnd/defaultDragOverlay.tsx
- size: line
- cause: renderer documentation assigns positioning to the provider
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

<!-- done: 18 findings, files read: 12 -->
