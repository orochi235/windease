## Inline provider config can cancel an active drag on an unrelated render
- where: src/react/dnd/DragProvider.tsx:78 (DragProvider)
- scenario: Use the README's inline `stackConfig={{ headerSize: 28 }}` or `splitConfig={{ gap: 6 }}` in a component that updates a clock or another piece of UI state while a pane is being dragged → the equal-valued object replaces the controller and effect cleanup cancels the drag. A render with identical effective options should preserve the session.
- evidence: read
- severity: medium
- size: design
- cause: controller lifetime keyed to configuration object identity
- confidence: sure

## Escape can leave a pending press able to start a drag
- where: src/react/dnd/pointerDrag.ts:160 (trackPress)
- scenario: Press a handle, hit Escape while still holding the mouse button below the threshold, then move four pixels → a drag starts and can commit on release. The pending press only watches movement and pointer release, and the controller installs its Escape handler only after the drag starts. Escape should abort the pending gesture too.
- evidence: read
- severity: medium
- size: function
- cause: Escape only watched after begin
- confidence: sure

## Releasing an Escape-canceled drag can still activate a click
- where: src/react/dnd/pointerDrag.ts:89 (trackPress)
- scenario: Drag from a clickable title bar, hit Escape and release over that title bar → the subscription tears down the window release listener on cancellation, so the click from the release is delivered and can activate or toggle the pane. Crossing the drag threshold should consume the associated release click even if the move was canceled.
- evidence: read
- severity: medium
- size: function
- cause: click suppression tied to an active drop
- confidence: sure

## One pending gesture can remove another gesture's selection or context-menu guard
- where: src/react/dnd/pointerDrag.ts:108 (trackPress)
- scenario: Put two fingers on different hold-to-drag handles. When one hold arms and the other is released, moves out of slop or is refused, the second press's cleanup removes the shared window context-menu callback still needed by the first. A pending mouse or pen press similarly removes the active drag's selection callback despite never having installed it. Each press should release only its own suppression.
- evidence: read
- severity: low
- size: function
- cause: DOM listener deduplication with shared callback identity
- confidence: sure

## Reordering a two-child horizontal flow container uses the vertical midpoint
- where: src/react/dnd/useDropIntentTarget.ts:153 (useDropIntentTarget)
- scenario: Render two same-height panels left to right in a CSS flex row with reorder enabled and no declared axis. Drag the right panel to the left half of the left panel at a point below its vertical midpoint → the resolver appends it again. Filtering the source leaves one rectangle, so axis inference defaults to y where the full row would give x.
- evidence: read
- severity: medium
- size: line
- cause: axis inferred after removing the source
- confidence: sure

## Changing a drop callback can reset the unpreviewed hit-test geometry
- where: src/react/dnd/useDropIntentTarget.ts:100 (useDropIntentTarget)
- scenario: Pass the README's inline `dropIntent` function and cause its parent to rerender while an insertion or split preview is shifting the target's children. Registration is replaced, so the next sample measures the already shifted boxes even though the preview attribute is set. A subsequent release at the same point can resolve a different seam or split from the one that opened the preview.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: design
- cause: baseline geometry scoped to callback registration
- confidence: sure

## Scroll translation moves cached sticky hit boxes even when the panes stay pinned
- where: src/react/dnd/useDropIntentTarget.ts:135 (useDropIntentTarget)
- scenario: Use the documented scrolling strip with a sticky first pane. Enter an accepted drop preview and let edge scrolling move the strip. The cached screen rectangle of the sticky pane translates with the container even after that pane has stopped at its sticky inset, so the resolver sees a seam or a split band at a different location from the pinned pane.
- evidence: read
- severity: medium
- size: design
- cause: one scroll delta applied to all child rectangles
- confidence: sure

## A replaced scroll wrapper leaves edge scrolling bound to the detached wrapper
- where: src/react/dnd/useDropIntentTarget.ts:99 (useDropIntentTarget)
- scenario: Keep a drop container under two mounted wrappers. On a responsive breakpoint, switch overflow and the stable `scrollRef` from the inner wrapper to the outer one. The target keeps scrolling the old wrapper even across rerenders, so dragging at the new wrapper's edge fails to scroll it.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: scroll element captured without observing ref retargeting
- confidence: sure

## Element split preview ignores the sticky position of its target pane
- where: src/react/dnd/useDropPreview.ts:122 (splitPreviewStyle)
- scenario: Enable `splitPreview="element"` on a scrolling strip with a sticky leading pane. Scroll until the pane is held at the inset, then hover a split band over it → the highlight uses the original unscrolled placement and scrolls away with the content, while the target itself remains pinned. The highlight should cover the half of the pane that is currently drawn.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/SplitPreview.tsx, src/react/presets/panel/PanelShell.tsx, src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: uses layout placement without sticky offset
- confidence: sure

## A hook-based hold grip misses the shipped long-press styles
- where: src/react/dnd/useDragHandle.ts:99 (useDragHandle)
- scenario: Spread `useDragHandle(id, { touchScroll: 'hold' })` onto a text or image grip as shown in the README. The hook supplies the drag-handle marker but omits the `data-windease-touch-scroll="hold"` marker that the shipped stylesheet requires to disable selection and the WebKit callout. A held finger can invoke the browser's text selection or callout on that grip even though the equivalent `<DragHandle>` gets the styles.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragHandle.tsx
- size: function
- cause: hold marker emitted only by the component
- confidence: sure

## A pending touch reorder still starts after touch scrolling is enabled
- where: src/react/dnd/useReorderSources.ts:96 (useReorderSources)
- scenario: Press a child configured with `reorder: true, touchScroll: 'hold'`. Before the delay elapses, update the container to `touchScroll: true` while keeping reorder enabled → the old timer can still pick up the child and claim touch moves, although the new configuration hands all touch input to scrolling.
- evidence: read
- severity: low
- size: line
- cause: pending press cleanup excludes touch-scroll changes
- confidence: sure

## A child can use markup inside a nested pane as its own reorder grip
- where: src/react/dnd/useReorderSources.ts:56 (isReorderGrip)
- scenario: Configure the outer row with `reorder: 'handle'` and give a nested row a `data-windease-handle` grip. If the inner row has reorder disabled while the outer row stays enabled, dragging that inner grip moves the enclosing pane. The ancestor search checks containment in the outer wrapper, so the inner grip becomes the outer pane's handle without the outer pane claiming it.
- evidence: read
- severity: low
- size: function
- cause: handle lookup crosses nested pane ownership
- confidence: likely

## A stable drop ref can point to a replacement without updating registration
- where: src/react/dnd/useDropTarget.ts:16 (useDropRegistration)
- scenario: Call `useDropTarget` in a parent and pass its object ref to a child that switches its root element on a local state update. The parent hook does not render, so its effect never sees the new element. Hit-testing keeps reading the detached root and drops on the visible replacement stop working.
- evidence: read
- severity: medium
- size: design
- cause: ref changes sampled only after the hook owner renders
- confidence: sure

## The tab model can identify the wrong active tab during an insertion preview
- where: src/react/dnd/useStack.ts:61 (useStack)
- scenario: In a two-tab stack with no explicit `activeId`, drag the second tab to the insertion seam before the first. Layout picks the first item from the prospective order and shows the second tab's pane, while `useStack` still marks the first tab active from the store's committed order. The active tab should match the displayed pane.
- evidence: read
- severity: low
- size: function
- cause: active tab derived from committed children instead of scoped layout
- confidence: sure

## The overlay type omits the tab-tear state passed to renderers
- where: src/react/dnd/defaultDragOverlay.tsx:10 (DragOverlayContext)
- scenario: Supply a typed custom overlay to distinguish a tab tearing onto a desktop from a normal append with no insertion index. Both otherwise have the same exposed hover fields, and `hover.tear` is supplied at runtime but cannot be accessed through the renderer's declared type. The context should expose the discriminator already provided by `DragState`.
- evidence: read
- severity: low
- size: line
- cause: duplicated hover type omits tear
- confidence: sure

## The public insertion callback describes the wrong index for a paged target
- where: src/react/dnd/useDropTarget.ts:43 (UseDropTargetOptions.getInsertionIndex)
- scenario: Register a paged target directly and follow the documented contract by returning index 0 before the first drawn child on the second page. The engine reads that as index 0 among all lifecycle-visible children and inserts before the first page's children. The public contract needs to distinguish the rendered subset from the actual index space, as the container resolver does with `visibleIndex`.
- evidence: read
- severity: medium
- size: line
- cause: rendered and lifecycle-visible children treated as equivalent
- confidence: sure

## Updating one drop binding can change which layered resolver wins
- where: src/react/dnd/useDropTarget.ts:19 (useDropRegistration)
- scenario: Register the same node twice using the controller's supported layering, first with a base resolver and then with an override. Give the base hook a new callback during a rerender while leaving the override mounted. Disposing and appending the base binding makes it win even though only its implementation was updated. The later override should stay above it.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine.ts
- size: design
- cause: callback updates reappend the registration layer
- confidence: sure

## Losing the browser window can strand an active drag
- where: src/react/dnd/pointerDrag.ts:160 (trackPress)
- scenario: Start a mouse drag, switch applications while still holding the button, then release in the other application. If the original window receives blur without a pointer release or cancel, both window release listeners keep waiting. Returning to the page leaves the ghost and selection guard active and the next drag is refused. The gesture should end when its window loses the interaction.
- evidence: read
- severity: medium
- size: function
- cause: no teardown path for window blur
- confidence: likely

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
