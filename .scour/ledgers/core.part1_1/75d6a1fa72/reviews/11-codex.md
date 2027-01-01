## A pane's own clip-path does not limit its pointer hit
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: A pane has a 200px border box and clip-path: inset(0 50% 0 0). A pointer in the right half passes the pane's border-box check and the ancestor checks. The host counts it as over the pane even though the pane's own clip cuts that half away.
- evidence: read
- severity: medium
- size: line
- cause: shape clipping is checked only on ancestors
- confidence: sure

## Pointer clipping reads the DOM from a core-path module
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: The module reads ownerDocument and walks styled ancestors, with getComputedStyle in bodyClips and client-rect reads in paddingClipBox. These are browser measurements in src/clip-box.ts, outside the brief's React and *-dom.ts adapter boundary.
- evidence: read
- severity: low
- fix: src/clip-box-dom.ts, src/container-host/dom.ts, src/dnd/DragController.ts, src/react/dnd/overlayMount.ts, src/react/workspace-measure.ts, src/react/clip-box.test.ts
- size: function
- cause: browser measurements live beside clipping arithmetic
- confidence: sure

## Ancestor clip paths suppress pointer hits on modal dialogs in the top layer
- where: src/clip-box.ts:194 (pointInVisibleBox)
- scenario: An app renders a dialog inside a sidebar with clip-path: inset(0), opens it with showModal(), and mounts a pointer-aware container in the dialog. A pointer inside the dialog but outside the sidebar is rejected by the sidebar's shape. The dialog is drawn in the top layer and escapes that clip.
- evidence: read
- severity: medium
- size: line
- cause: the ancestor walk ignores its aboveTopLayer flag before applying shape clips
- confidence: sure

## An empty rectangular clip acquires visible bounds when turned
- where: src/clip-path.ts:123 (clipPathBounds)
- scenario: A workspace root is rotated 45 degrees and has clip-path: inset(0 50%). The inset has zero width and paints nothing. Transforming its degenerate rectangle produces an enclosing box with positive width and height, so workspace seam clipping can leave a seam across the fully clipped root.
- evidence: read
- severity: low
- size: function
- cause: degenerate shape bounds are transformed as visible geometry
- confidence: sure

## Collapse projection omits the visible viewport from departure hooks
- where: src/collapse.ts:366 (projectedDepartureState)
- scenario: A scrolled container installs a strategy whose depart hook chooses its next state based on context.layoutViewport.x. During an auto-unsplit, the predicted state used by a collapse policy receives no layoutViewport and takes the hook's fallback. The committed move supplies the actual scrolled viewport via the host, so the policy can see a different state and give a different collapse extent.
- evidence: read
- severity: medium
- size: function
- cause: projected departure context drops the host's layoutViewport
- confidence: sure

## Projected stack fallback chooses from the page before the departure hook
- where: src/collapse.ts:395 (projectContainerDeparture)
- scenario: A custom strategy wrapping a paged stack switches from page 0 to page 1 in depart. Moving the active page-0 tab out of the container runs depart before stack fallback in the store, so fallback can select a page-1 tab. The collapse projection chooses the replacement tab first with the old page state, then attaches the new state to that config. A collapse policy that reads activeId can answer differently for the prospective and committed trees.
- evidence: read
- severity: medium
- size: function
- cause: projected fallback runs before state settlement
- confidence: sure

## Percentage rounding in a computed transform length resolves to zero
- where: src/css-length.ts:49 (cssLength)
- scenario: A pane authors translate: round(down, 50%, 10px). The browser keeps percentage-dependent math in the computed value and evaluates it against the pane width. When windease resolves the length for its resized frame, the parser rejects round and the transform reader substitutes zero, so its predicted position disagrees with the drawn pane.
- evidence: read
- severity: low
- size: function
- cause: the transform length reader omits CSS rounding functions
- confidence: likely

## An explicitly hidden pane still takes pointer hits
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: A host keeps a pane mounted with visibility: hidden during a CSS transition. The pane retains its border box, so pointer sampling still reports a hit inside it and the host treats the pointer as over the pane. Workspace seam measurement already excludes panes whose computed visibility is hidden.
- evidence: read
- severity: medium
- size: line
- cause: the hit check ignores the pane's computed visibility
- confidence: sure

## SVG view-box clip paths use the clipped element's own bounds
- where: src/clip-box.ts:99 (shapeReference)
- scenario: An SVG has viewBox="0 0 200 100", and a group occupying the leftmost 100 user units contains an HTML pane in a foreignObject. With clip-path: inset(0 50% 0 0) view-box on the group, the full 100-unit width remains visible. The reference resolver uses the group's 100-unit bounds, so pointer clipping rejects its right half.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: function
- cause: the reference resolver treats view-box as the element's border box
- confidence: sure

## A new preview wrapper filters a promoted child by its unmounted record
- where: src/child-slot-projection.ts:28 (childSlotProjection)
- scenario: A throttled host still draws auto-unsplit group G while truth has already promoted its survivor S. Its includeChild admits G and excludes S. A hand preview wraps S with a dragged pane. The wrapper borrows S from the pre-drop truth row and is filtered out, even though its incumbent's mounted slot is G and would pass the same filter for a preview without the wrapper.
- evidence: read
- severity: medium
- size: function
- cause: the created-wrapper branch skips mounted-slot resolution for the incumbent
- confidence: likely

## Files read

src/child-slot-projection.ts
src/child-sort.ts
src/clip-box.ts
src/clip-path.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/css-length.ts

<!-- done: 10 findings, files read: 9 -->
