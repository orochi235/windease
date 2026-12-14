## Removed affordances accumulate for the lifetime of their layer
- where: src/react/affordances.tsx:110 (AffordanceLayer)
- scenario: Keep a desktop container mounted while opening and closing windows with fresh node IDs. Each window's controls, resize edges and drag band add IDs to firstSeen, and closing it never removes them. The map grows with all windows ever opened instead of the live handles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handle order cache has no eviction
- confidence: sure

## A secondary mouse button can reveal a hidden pane
- where: src/react/RevealHandle.tsx:129 (RevealHandle)
- scenario: Right-press a hidden sidebar's reveal handle, move in the opening direction beyond the threshold and release. The pointerdown starts the same captured gesture as a left press and the release shows the pane. A context-menu press should not operate the reveal handle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pointerdown accepts every mouse button
- confidence: sure

## A second pointer can change or take over a reveal gesture
- where: src/react/RevealHandle.tsx:168 (RevealHandle)
- scenario: Hold one finger on the hidden sidebar's reveal handle and bring a second finger onto it. The second press cancels and replaces the first gesture, and movement from either captured pointer can now contribute to the replacement's travel. Releasing the second finger can reveal the sidebar based on coordinates from both fingers. Only the pointer that started the gesture should affect it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer identity is checked only on release
- confidence: sure

## A stale reveal handle can throw after the pane has already been shown
- where: src/react/RevealHandle.tsx:58 (RevealHandle)
- scenario: Use the documented lifecycle publication dwell, then show a hidden sidebar through the host while its reveal handle is still displayed. Press Enter on that handle or finish a drag before the hidden record is republished. Both paths call commitReveal, which calls showNode again and throws illegal-transition for a node already visible.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: showing the target does not revalidate its live lifecycle
- confidence: sure

## Escape ends reveal state but leaves its pointer captured
- where: src/react/RevealHandle.tsx:175 (RevealHandle)
- scenario: Start dragging a reveal with the mouse down and press Escape. The handler removes the window release watcher, clears gesture state and reports inactivity, but capture keeps routing pointer events to the cancelled handle until the button is physically released.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyboard cancellation bypasses the capture cleanup
- confidence: sure

## Assistive technology cannot activate a reveal through the button's click action
- where: src/react/RevealHandle.tsx:199 (RevealHandle)
- scenario: Activate the named show button with a screen reader's button activation command that emits click without a pointer press or keydown. The native button has no click handler, so it leaves the pane hidden. The same button works when a physical Enter key reaches onKeyDown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal listens to physical input and omits semantic button activation
- confidence: sure

## A covered floating window's drag band intercepts the front window
- where: src/react/affordance-hit.ts:74 (hitArea)
- scenario: Render two overlapping ordinary floating panes with affordances and a title-band handleSize. Place the back pane so its title band lies under the front pane's content below the front pane's title band. Both panes and both handles have z-index 1, and the separate affordance layer renders later. A press in the front pane's content hits the back pane's handle and can move the back pane.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/Container.tsx, src/react/presets.tsx, src/layout/floating.ts
- size: design
- cause: sibling handle stacking cannot distinguish windows sharing a depth
- confidence: sure

## Inline root positioning and size defeat workspace zoom
- where: src/react/Workspace.tsx:281 (WorkspaceRoot)
- scenario: Size a root through its public style prop, for example style={{ width: 240, position: 'relative' }}, and select its ID as zoom. The zoomed root still gets those inline styles, which override the zoom selector's width:auto and position:absolute. It remains a narrow box in the host layout instead of filling it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom leaves conflicting host inline styles on the root
- confidence: sure

## Workspace seams can stay at their old position after a CSS-only move
- where: src/react/Workspace.tsx:196 (Workspace)
- scenario: Use fixed-size roots in a fixed-size workspace and change their alignment through a CSS state such as :hover on their flex row. When both roots move without resizing, neither the observed roots nor the wrapper sends a resize and there is no React commit. The visible seam and its hit target remain at the old position.
- evidence: read
- severity: low
- fix:
- size: design
- cause: measurement reacts to size and React commits only
- confidence: sure

## An explicit focus move from a child to its ancestor leaves the child focused in the DOM
- where: src/react/focus/domFocusAdapter.ts:28 (createDomFocusAdapter.present)
- scenario: Focus a child pane inside a focusable recursive panel, then call store.focusNode on the recursive panel. The adapter sees the child's wrapper inside the panel's wrapper and returns. The child wrapper retains DOM focus while model focus and subsequent navigation refer to the parent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: containment is treated as focus ownership across nested panes
- confidence: sure

## Focus retry can pull the caret into a replacement store
- where: src/react/focus/FocusProvider.tsx:165 (FocusProvider)
- scenario: Use the layout long enough for an in-layout store notification to increment presentSeq, then focus an outside input and replace the Provider's store with a store whose corresponding pane is already focused. The subscription seeds lastFocused to avoid pulling the caret in on a swap, but the retry effect runs on the new store with the old nonzero sequence and focuses its pane anyway.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: post-commit retry sequence outlives the store that requested it
- confidence: sure

## A committed focus move can be lost when its target mounts afterward
- where: src/react/focus/FocusProvider.tsx:155 (FocusProvider)
- scenario: With DOM focus on an external toolbar button, handle its click by showing a previously hidden pane and calling store.focusNode on it. If the store notification precedes React's commit, the adapter cannot find the pane and caretOurs is still false, so no retry is scheduled for this explicit move. The toolbar keeps focus after the target appears even though the store selected the pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit focus changes only retry when the layout already owns the caret
- confidence: sure

## Flow geometry stays stale when a flow container scrolls
- where: src/react/focus/useFlowGeometry.ts:65 (useFlowGeometry)
- scenario: Place a CSS flow list in an overflow scroller whose box is the flow container. Scrolling the list changes its panes' viewport rectangles relative to the container without resizing either. When the published container origin and other React state stay fixed, the hook does not remeasure and navigation comparing panes across containers still scores their pre-scroll positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow rects have no scroll invalidation
- confidence: sure

## Withheld workspace panes remain keyboard navigation destinations
- where: src/react/Workspace.tsx:278 (WorkspaceRoot)
- scenario: Mount two workspace roots containing fixed-viewport Containers under the documented focus and geometry providers. Zoom one root and press F6 from one of its panes. The withheld root is hidden by CSS alone, so its store nodes remain visible and its fixed viewport continues publishing positive child rects. Navigation can select a withheld pane whose wrapper cannot receive DOM focus, leaving the visible pane without the layout's tab stop.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: workspace presentation state is missing from focus eligibility
- confidence: sure

## A focus provider can choose its entry tab stop in another subtree
- where: src/react/focus/FocusProvider.tsx:180 (FocusProvider)
- scenario: Use one store and GeometryProvider for two separately rendered roots, with FocusProvider around only the second root. With no focused pane, the first navigable leaf of the first root wins the entry calculation. None of the wrappers inside the focus provider gets tabIndex 0, so a keyboard user cannot Tab into the subtree the provider binds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: entry selection uses the whole store instead of the bound subtree
- confidence: sure

## Hidden flow panes leave rects behind even after their nodes are removed
- where: src/react/focus/useFlowGeometry.ts:37 (useFlowGeometry)
- scenario: Hide a visible flow child so Container removes its wrapper while keeping the node in childKey. The next measurement resets published.current without deleting that child's old rectangle. Unregister the hidden child later and the effect cleanup no longer knows its ID. Repeating hide-then-close with new panes leaves an unbounded set of stale rectangles while the GeometryProvider stays mounted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurements discard ownership of missing child rects without deleting them
- confidence: sure

## A nested flow container's view translation disappears from focus geometry
- where: src/react/focus/useFlowGeometry.ts:35 (useFlowGeometry)
- scenario: Give a nested flow Container a horizontal view translation of 100px alongside a sibling pane in its placed parent. Both the container's measured rect and its children's measured rects include the translation, so subtracting the former cancels it. The published parent slot still starts at the untranslated position. A pane that moved to the right of the sibling can still be scored as being on its left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow measurement composes a transformed child offset against an untransformed slot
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

<!-- done: 17 findings, files read: 8 -->
