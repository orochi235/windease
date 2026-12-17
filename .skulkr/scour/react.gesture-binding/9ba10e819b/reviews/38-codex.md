## Workspace seams stay behind when an open shadow-root frame scrolls
- where: src/react/Workspace.tsx:542 (Workspace)
- scenario: Render two workspace roots through a React portal into an open shadow root on a workspace descendant and scroll an overflow frame inside that shadow root. The measured seam and its clip stay at their old positions until another update, because element scroll events do not cross the shadow boundary and scrolling changes no observed box size. The seam should follow the roots on scroll.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll listener only on the workspace element
- confidence: sure

## A store replacement can leave workspace resize mode and bury marks set
- where: src/react/Workspace.tsx:613 (Workspace)
- scenario: While a custom workspace handle has called onActive(true) and onArm(rootId), swap the Provider store to another store with the same root IDs. The keyed layer unmounts, its custom wrapper disables the old callbacks, and the workspace retains dragging and armedId across the swap. The new roots can inherit the old bury mark and children can remain in resize mode with no gesture held.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: gesture owner remount leaves workspace state intact
- confidence: sure

## Keyboard reveal can select a CSS-hidden child
- where: src/react/RevealHandle.tsx:46 (focusRevealed)
- scenario: Render a workspace with a FocusProvider inside the root being revealed and the seam outside that provider. After Enter reveals the root, the unbound fallback focuses its workspace box and calls focusRevealed without a binding. With a CSS-hidden first child and a visible second child, the first child can get model focus while the DOM stays on the workspace box. Keyboard reveal should focus an available pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbound workspace fallback skips pane DOM eligibility
- confidence: likely

## The tab entry can disappear when the only rendered pane has CSS-hidden children
- where: src/react/focus/FocusProvider.tsx:338 (FocusProvider)
- scenario: Render one focusable container pane and give all of its placed child wrappers display:none through CSS while leaving the children visible in the store. With no selection, navigableLeaves finds the children from the published layout and leaves out their focusable parent. The later DOM filter eliminates those children and gives every wrapper tabIndex -1. The visible parent should carry the entry tab stop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM eligibility is checked after choosing leaves
- confidence: sure

## Focus lookup treats unslotted light DOM as visible
- where: src/react/focus/domFocusAdapter.ts:57 (findInDomScope)
- scenario: Attach an open shadow root to a host inside FocusProvider and omit the slot for a light-DOM pane under it. The pane remains in querySelectorAll and can pass the display, visibility and scope tests, although it is absent from the rendered tree. It can take the sole roving tab stop or be chosen for an F6 move that cannot place DOM focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: light-DOM search accepts elements outside the flattened tree
- confidence: sure

## Flow measurement can publish a duplicate renderer's child geometry
- where: src/react/focus/useFlowGeometry.ts:76 (useFlowGeometry)
- scenario: Render the same flow root twice, as supported by the duplicate-root geometry path. Put a nested flow container inside each copy. Resize or scroll the copy that lost ownership of the root rect. Its flow hook can overwrite the winning renderer's descendant rects, so directional navigation scores panes at the wrong positions.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx
- size: function
- cause: flow publishing ignores geometry ownership
- confidence: sure

## Custom drag listeners keep an obsolete sticky-track offset after scroll
- where: src/react/affordances.tsx:332 (AffordanceLayer)
- scenario: A custom renderer captures dispatch in a window pointermove listener on pointerdown, then an enclosing scroller moves while the drag is held on a sticky grid seam. The mounted guard still passes, but that callback subtracts the sticky displacement from the render at pointerdown. Point-based resize can jump or land at the wrong track position. The event should use the latest committed sticky displacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retained dispatch closes over render-time offsets
- confidence: sure

## A pane inside closed details can take the tab stop
- where: src/react/focus/domFocusAdapter.ts:96 (isVisibleFocusTarget)
- scenario: Keep a placed pane mounted in the content of a native details element and close the element. The pane and its ancestors can still have visible visibility and non-none display in computed styles, even though the browser suppresses the details content. FocusProvider can preserve the pane's tab stop or navigate to its retained rect, leaving the caret where it was. The summary and visible panes should remain reachable.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: native concealment is absent from visibility and mutation checks
- confidence: sure

## A reveal press can retain its window listeners while Suspense hides the workspace
- where: src/react/RevealHandle.tsx:298 (RevealHandle)
- scenario: Press a reveal handle, then let an enclosing Suspense boundary show its fallback while keeping the workspace mounted. useGesture cancels on layout-effect disconnect, but the handle's passive cleanup does not run then. Its window listeners and press record survive while hidden, and the workspace still reports a resize in progress until another pointer event ends the old press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer teardown uses a passive effect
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

<!-- done: 9 findings, files read: 9 -->
