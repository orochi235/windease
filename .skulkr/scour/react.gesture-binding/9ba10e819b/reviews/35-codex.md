## Keyboard reveal of a nested pane loses focus inside a workspace
- where: src/react/RevealHandle.tsx:70 (revealAndFocus)
- scenario: Put a strip with a hidden focusable panel inside a WorkspaceRoot, omit the optional FocusProvider, and activate the strip's reveal button with Enter. The panel becomes visible, but the enclosing workspace suppresses the store-focus path and the retry searches for a WorkspaceRoot with the panel's ID. The button disappears and the panel never receives store focus. The same strip outside Workspace focuses the revealed panel.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: workspace ancestry mistaken for a workspace-root reveal
- confidence: sure

## A fixed workspace root loses its seam under a non-clipping overflow ancestor
- where: src/react/Workspace.tsx:304 (measure)
- scenario: Lay out a viewport-fixed sidebar as a WorkspaceRoot inside a narrow overflow-hidden wrapper with no transform or containment. CSS lets the fixed root escape that wrapper. The workspace clips its seam against the narrow wrapper anyway, removing the hit target when the seam is outside the wrapper's box even though both panes are visible.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: containing-block overflow exception only handles absolute positioning
- confidence: likely

## A lower-layer pager removes the resize hit target of a window above it
- where: src/react/affordances.tsx:386 (AffordanceLayer)
- scenario: Use a page strategy with a bottom switcher bar as the icon layer of a desktop strategy. Place a resizable window so its south edge sits a few pixels inside that bar. The desktop puts both the window and its resize affordance above the bar, but the binding subtracts the bar from the hit box anyway. The visible south edge cannot be grabbed where it overlaps the bar.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: page-bar clipping ignores affordance depth
- confidence: sure

## A stale desktop control raises a pane in its new parent
- where: src/react/affordance-hit.ts:24 (raiseOnPress)
- scenario: With throttled publication, move a desktop pane programmatically to another desktop configured with `raise: 'click'`. Before the old desktop publishes the removal, click the pane's old minimize button. The press raises the pane in the new desktop because it reads live membership, although the old desktop's dispatch has no live control for that pane. The previous control should have no effect on the new desktop's stacking order.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx, src/react/AffordanceHandle.tsx
- size: function
- cause: live membership used without checking which container rendered the affordance
- confidence: likely

## Shift+arrow can move a pane toward a target that an ordinary arrow skips
- where: src/react/focus/FocusProvider.tsx:416 (FocusProvider)
- scenario: In a placed row of three focusable panes, make the middle pane CSS `visibility: hidden` while the store still considers it visible. Right Arrow on the first pane filters out the middle wrapper and navigates to the third. Shift+Right Arrow uses the unfiltered geometry and takes the middle pane's slot, even though the shortcut is defined in terms of the same directional target.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: move resolution bypasses the DOM visibility filter used by navigation
- confidence: sure

## CSS display hiding can leave the focus scope without a working tab stop
- where: src/react/focus/domFocusAdapter.ts:73 (isVisibleFocusTarget)
- scenario: In a strategy-placed row, apply `display: none` to the selected pane's chrome or an ancestor while its node stays visible in the store. Its synthetic geometry still reports a placement and computed visibility remains visible. The adapter accepts the hidden wrapper and the provider keeps the selected pane as the only roving tab stop, so Tab skips the visible sibling panes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: visibility predicate ignores display suppression
- confidence: sure

## A viewport resize can leave a flow pane's published position stale
- where: src/react/focus/useFlowGeometry.ts:89 (useFlowGeometry)
- scenario: Center a fixed-width flow Zone in the viewport with CSS and read its child's rect through `useGeometrySource()`. Resize the window without changing either box's dimensions or triggering a React render. The zone and child move, but the hook observes only their size, descendant mutations, and scrolling. The reader receives the old x coordinate until another event forces measurement. The built-in keyboard path explicitly refreshes geometry, so that path can mask the stale publication.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: flow measurements omit viewport resize events
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 7 findings, files read: 9 -->
