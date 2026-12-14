## Changing the reveal axis mid-drag applies the release movement to the old axis
- where: src/react/RevealHandle.tsx:159 (RevealHandle)
- scenario: Hide a Workspace root with an x-axis seam, start revealing it, then change the Workspace to a y-axis seam for the same root during a responsive layout change. The reveal keeps its root-based key. Pointer moves use the new axis, but the window pointerup listener still uses the x-axis step it captured at pointerdown. A final horizontal movement can show the root even though the gesture never reached the threshold on the new vertical seam.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx, src/react/affordances.tsx
- size: function
- cause: active reveal survives a change of gesture geometry with a stale release closure
- confidence: sure

## Inline display styles keep hidden and withheld workspace roots visible
- where: src/react/Workspace.tsx:312 (WorkspaceRoot)
- scenario: Give a WorkspaceRoot `style={{ display: 'flex' }}` to arrange its contents and zoom a different root or hide this one with a seam. The inline display survives, beating the stylesheet's `display: none` for the resulting hidden or withheld state. The root still paints and occupies layout space.
- evidence: read
- severity: medium
- size: line
- cause: host inline display overrides workspace visibility
- confidence: sure

## Click-to-raise uses a stale mode after the parent config changes during the click
- where: src/react/affordance-hit.ts:98 (clickRaiseHandler)
- scenario: A button inside a panel uses its click handler to turn off the parent's `raise: 'click'` config through the store. The event bubbles to the wrapper before its handler is replaced, and the wrapper still raises the panel even though the current mode is off. Affordance presses already read the current mode.
- evidence: read
- severity: low
- size: function
- cause: click handler only checks raise mode during render
- confidence: sure

## Workspace seam labels retain old root names after a title edit
- where: src/react/Workspace.tsx:136 (arrangementKey)
- scenario: Rename a root with `store.setMeta(id, { title: 'Inspector' })` while the workspace geometry stays fixed. The workspace snapshot string stays equal, so its affordance layer does not rerender and the seam or reveal button keeps announcing the old title.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: function
- cause: seam labels depend on node metadata outside the workspace subscription
- confidence: sure

## A reveal inside an iframe misses the pointer release and Escape
- where: src/react/RevealHandle.tsx:155 (RevealHandle)
- scenario: Portal a workspace into a same-origin iframe and drag a reveal handle there. The handle receives pointerdown and pointermove, but watchRelease and cancelOnEscape listen on the outer window. Releasing or pressing Escape inside the frame leaves the reveal armed and the workspace marked as dragging.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: function
- cause: gesture listeners use the module's window instead of the handle's window
- confidence: sure

## Padded grid seams can intercept presses on a frozen column
- where: src/react/affordances.tsx:129 (AffordanceLayer)
- scenario: Scroll a grid with a frozen column until a column seam's visual strip sits 1px beyond the frozen column. The raw rect does not intersect the frozen band, so clipping leaves it alone. The built-in 4px hit pad covers the last 3px of the frozen column, and the seam's z-index 3 beats the frozen cell's 2. A press on that part of a frozen cell starts a resize.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: clipping uses the drawn seam instead of the pointer hit area
- confidence: sure

## React autofocus can leave DOM focus and model focus on different panes
- where: src/react/focus/FocusProvider.tsx:81 (FocusProvider)
- scenario: Mount an unfocused layout whose second pane contains an input with `autoFocus`. React focuses the input in the mount commit before the provider's passive focusin listener attaches. The store stays unfocused and the provider can give the first pane the entry tab stop. Pressing F6 from the autofocus input does nothing because the store has no current pane.
- evidence: read
- severity: medium
- size: function
- cause: binding subscribes to future focus events without reading the initial active element
- confidence: sure

## Keyboard navigation accepts a policy target withheld by Workspace zoom
- where: src/react/focus/FocusProvider.tsx:285 (FocusProvider)
- scenario: Zoom the main root and press an arrow from one of its panes. A navigationPolicy that routes that arrow to a sidebar panel still returns a valid model id because zoom leaves the sidebar's lifecycle visible. The key is consumed and store focus moves into the withheld sidebar, where the wrapper cannot receive DOM focus. Workspace zoom promises to exclude those roots from arrow navigation.
- evidence: read
- severity: medium
- size: function
- cause: keyboard destination is accepted without checking the rendered workspace visibility
- confidence: sure

## Presenting focus inside a shadow root can steal it from the selected pane's input
- where: src/react/focus/domFocusAdapter.ts:37 (createDomFocusAdapter)
- scenario: Render the layout inside a shadow root, focus an input in a pane, then change that pane's metadata in the store. The provider re-presents the same pane while its caret belongs to the layout. The document's active element is the shadow host, so the adapter misses that the input is already in the selected pane and focuses the wrapper instead. Clearing model focus likewise cannot blur the active input through the shadow host.
- evidence: read
- severity: medium
- size: function
- cause: active element lookup is scoped to the document instead of the wrapper's root
- confidence: sure

## Moving a flow root without resizing it leaves navigation coordinates stale
- where: src/react/focus/useFlowGeometry.ts:73 (useFlowGeometry)
- scenario: Place a fixed-size flow root below a native details element and a second root beside it. Open the details element so the browser pushes the flow root down without resizing it or committing any React update. The flow root and pane ResizeObservers see no size change, and no scroll event is required. An arrow crossing roots still scores the flow panes at their former positions.
- evidence: read
- severity: medium
- size: function
- cause: geometry invalidation misses position-only moves driven by browser layout
- confidence: sure

## A tiled gutter can take pointer presses through the lowest floating window
- where: src/react/affordance-hit.ts:75 (hitArea)
- scenario: Wrap a strip in `floatingStrategy(stripStrategy)`, give the first floating window a title-only `handleSize`, and place it over a strip gutter. The gutter uses the default z-index 1, matching that floating window's rank, and renders later than the window. Clicking the floating window's body where the gutter crosses it can resize the underlying tiles.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/Container.tsx
- size: design
- cause: the tiled affordance overlay shares the first floating pane's stacking rank
- confidence: sure

## Ending one seam gesture clears another seam's armed pane indicator
- where: src/react/affordances.tsx:165 (AffordanceLayer)
- scenario: Use two fingers to arm two Workspace seams joining independent pairs of roots. Lifting the first finger clears the shared armed id even while the second seam remains armed. The second root can still hide on release after its confirmation indicator has disappeared.
- evidence: read
- severity: low
- size: function
- cause: active gestures are tracked by handle but armed targets share one unscoped callback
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

<!-- done: 12 findings, files read: 8 -->
