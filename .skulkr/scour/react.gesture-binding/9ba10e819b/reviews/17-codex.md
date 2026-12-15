## An interrupted render can reorder mounted affordance handles
- where: src/react/affordances.tsx:154 (AffordanceLayer)
- scenario: Start a transition that renders the layer with a handle removed, then suspends in a sibling. When a press on the still-mounted handle raises its window and triggers an urgent render with the original handles, the first-seen map has already forgotten the pressed handle. It can now sort behind other handles and move in the DOM during its press, defeating the stable ordering used to preserve pointer capture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render writes the order shared with the committed tree
- confidence: sure

## Workspace zoom replaces the caller's CSS containment
- where: src/react/Workspace.tsx:360 (Workspace)
- scenario: Set `style={{ contain: 'layout paint' }}` on a workspace inside an application with overlapping UI, then zoom a root. Replacing that value with `size` removes the caller's paint clipping and layout containment for the duration of zoom. Keep the requested containment while adding size containment to hold the pre-zoom footprint.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zoom overwrites the contain property
- confidence: sure

## Grabbing a per-item grid resize handle can move the cell first
- where: src/react/affordance-hit.ts:29 (raiseOnPress)
- scenario: In an auto-placed grid with per-item resize handles and `raise: 'click'`, press the handle of a cell that is earlier in child order. Grid's handle has bounds, a childId and one affected item, so the strip/split/multiple-pane guard lets it raise the child to the end. The grid places it at a different cell before the resize has moved, and the drag continues against the moved cell. The handle should leave the cell in place and resize it where the user grabbed it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tiled-resize detection omits per-item grid handles
- confidence: sure

## Keyboard reveal discards the user's focus
- where: src/react/RevealHandle.tsx:235 (RevealHandle)
- scenario: Tab to a workspace's reveal button and press Enter. Showing the root removes the focused button. Focus falls back to the document and the previously selected pane does not reclaim it, since focusing the workspace seam was outside any pane and showing a root need not change model focus. Place focus on the revealed content or a surviving control after the keyboard activation.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/focus/FocusProvider.tsx
- size: design
- cause: successful keyboard reveal removes the active element without a focus handoff
- confidence: sure

## React controls cannot suppress the focus provider's F6 shortcut with preventDefault
- where: src/react/focus/FocusProvider.tsx:266 (FocusProvider)
- scenario: A pane embeds a React editor that assigns F6 to a local command and calls preventDefault in its onKeyDown. The focus provider's native bubble listener runs before React's delegated bubble handler on the React root, so the defaultPrevented guard misses it. The same key issues a layout-wide focus command and moves the caret out of the editor. A child handler that consumes the key should keep it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native bubble listener precedes delegated React handlers
- confidence: sure

## An in-layout pointer press is mistaken for an outside press in a shadow root
- where: src/react/focus/FocusProvider.tsx:125 (FocusProvider)
- scenario: Mount the layout in an open shadow root and drag an already-focused pane across parents. The document listener gets the shadow host as the pointerdown target, so it sets aimedOutside for a press inside the layout. When the drag removes the focused wrapper and emits focusout without a related target, the handler clears caret ownership. The drop keeps the model id unchanged, so the same-id restoration path skips restoring the caret to the moved pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outside-press detection uses the retargeted event target
- confidence: sure

## Flow geometry marks an unmeasured collapse state as explicitly open
- where: src/react/focus/useGeometrySource.ts:106 (useGeometrySource)
- scenario: Put a focusable empty container in CSS flow with a collapsePolicy that reports extent zero for it. The flow adapter reports its still-measurable CSS box without any collapse metadata. The geometry source returns false anyway, so navigableLeaves skips its documented collapse-policy fallback and includes the closed pane in the keyboard cycle. Flow measurements should leave collapse unknown.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts, src/react/focus/usePublishGeometry.ts
- size: function
- cause: a missing collapsed flag is treated as an explicit open state
- confidence: sure

## A placed preset's inner shell is used as the flow geometry origin
- where: src/react/focus/useFlowGeometry.ts:47 (useFlowGeometry)
- scenario: Put a flow-mode preset inside a placed strip and offset its inner shell with a fitted view or its own CSS margin. The preset passes the inner shell as elementRef and that element already has the matching data-node, so closest stops there and never finds the outer data-placement-box. The registry supplies the outer slot's origin but measure subtracts the inner shell's actual origin, losing its offset when publishing descendants and giving directional navigation the wrong positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM origin lookup starts at the shell instead of the placement box
- confidence: sure

## Enabling desktop dragging after resize makes the title grip cover resize edges
- where: src/react/affordances.tsx:156 (AffordanceLayer)
- scenario: Render a desktop window with edge resizing enabled and title dragging disabled, then enable title dragging through the window or container options. The new drag handle is put after the existing resize handles at the same depth. Where the title band overlaps a top edge or corner, pressing the resize edge now starts a window move. With the same options enabled initially, the strategy emits the title handle first and the resize edge wins. Pointer priority should be the same for both sequences.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stable mount order also controls hit priority between different handle kinds
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 9 findings, files read: 8 -->
