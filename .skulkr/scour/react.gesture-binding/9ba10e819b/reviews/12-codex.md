## Workspace keeps an obsolete seam when an endpoint gains a parent
- where: src/react/Workspace.tsx:131 (arrangementKey)
- scenario: A host renders two nodes with WorkspaceRoot and Container, then uses the store to move one node under a third container while leaving its DOM box mounted. If lifecycle, hints, locks and dimensions stay the same, the subscription snapshot stays equal and the seam stays rendered. Dragging it does nothing because dispatch resolves current membership and rejects it. The seam should disappear when its endpoint ceases to be a root.
- evidence: read
- severity: medium
- size: line
- cause: membership omitted from the arrangement snapshot
- confidence: sure

## Zoom collapses a workspace whose height comes from its roots
- where: src/react/Workspace.tsx:311 (WorkspaceRoot)
- scenario: A workspace with ordinary auto height contains in-flow roots sized by their content. Zoom one root. The shipped CSS removes the selected root from flow with absolute positioning and hides the others with display none. The workspace loses all its content height, leaving the selected root with a zero-height area instead of the workspace it previously occupied.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/styles.css
- size: design
- cause: zoom removes all root boxes from normal flow
- confidence: sure

## Workspace adds root padding and borders to the requested seam size
- where: src/react/Workspace.tsx:315 (WorkspaceRoot)
- scenario: Give a root a 200px content-box width and 10px padding on each side, then move its horizontal seam 8px. The seam starts from the measured 220px border box and requests 228px, but Workspace assigns 228px as the content width. The box becomes 248px, moving the seam farther than requested and invalidating bounds based on the measured widths.
- evidence: read
- severity: medium
- size: function
- cause: measured border-box dimensions written as CSS content-box dimensions
- confidence: sure

## Hit padding can make a visible reveal handle open a different pane
- where: src/react/RevealHandle.tsx:220 (RevealHandle)
- scenario: In a strip packed to its end, hide two trailing panes. The strip emits adjacent 4px reveal handles facing backward. The later handle's default 4px hit padding covers the earlier handle's entire painted strip, and its later DOM position wins at the same depth. A pointer dragged from the earlier painted handle reveals the later pane.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx, src/react/affordances.tsx, src/react/affordance-hit.ts
- size: function
- cause: equal-depth hit padding overlaps adjacent painted handles
- confidence: sure

## Resizing with the keyboard sends focus away from the gutter
- where: src/react/focus/FocusProvider.tsx:193 (FocusProvider)
- scenario: Focus a pane, tab to a separator rendered beside the pane, and press a resize arrow. The store publishes the new size with the same focused pane. The provider sees that the caret is inside its subtree and focuses the pane wrapper, taking focus from the separator. Subsequent arrows navigate instead of resizing, and the separator's blur cancels its keyboard gesture.
- evidence: read
- severity: medium
- size: function
- cause: unchanged model focus is reapplied while the caret is already on a live control
- confidence: sure

## Focus presentation interrupts editing inside a nested nonfocusable node
- where: src/react/focus/domFocusAdapter.ts:57 (createDomFocusAdapter.present)
- scenario: A focusable panel contains a nonfocusable group with a text input. Focusing the input makes the provider climb to the panel's focus capability. On a subsequent store notification, the adapter compares the input's nearest data-node, the group, to the panel wrapper. It focuses the panel wrapper and takes the caret out of the input even though the same model selection still owns it.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts, src/react/focus/FocusProvider.tsx
- size: function
- cause: presentation uses a different DOM ownership rule from focus adoption
- confidence: sure

## Shift-arrow can send a pane into a withheld workspace root
- where: src/react/focus/FocusProvider.tsx:284 (FocusProvider)
- scenario: In a zoomed workspace, use a navigationPolicy that chooses a tool pane by ID from another root. That pane remains visible in the store while its WorkspaceRoot is withheld in the DOM. An ordinary arrow rejects the result at the withheld-root check, but Shift-arrow can reparent the focused pane into the withheld root if the transfer is accepted. The two commands should use the same set of available destinations.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/move.ts
- size: function
- cause: workspace visibility is checked only on the navigation branch
- confidence: sure

## F6 cannot enter the pane ring from a toolbar before a pane has focus
- where: src/react/focus/FocusProvider.tsx:258 (FocusProvider)
- scenario: Mount the documented focus and geometry providers with visible panes and no initial store selection. Tab first to a toolbar button or a workspace seam inside FocusProvider but outside any pane. F6 and Shift+F6 return before resolving the advertised pane cycle, even though the layout has navigable panes.
- evidence: read
- severity: low
- size: function
- cause: cycle intents require an existing model focus
- confidence: sure

## Flow geometry drops the chrome offset of an inset nested container
- where: src/react/focus/useFlowGeometry.ts:45 (useFlowGeometry)
- scenario: Render a placed group with chrome consisting of a 40px header followed by a flow Container for that group's children. The parent publishes the top of the group's outer slot. Flow geometry subtracts the actual inner container origin and substitutes the outer slot origin, placing every reported child 40px above its painted position. An arrow from a neighboring pane can choose the wrong child or miss the group in that direction altogether.
- evidence: read
- severity: medium
- size: function
- cause: the nested layout element and its parent's published slot are treated as the same origin
- confidence: sure

## React key handlers cannot prevent the provider's F6 navigation
- where: src/react/focus/FocusProvider.tsx:310 (FocusProvider)
- scenario: An editor inside a focused pane handles F6 with a React onKeyDown and calls preventDefault to reserve it for an editor command. The native listener on the focus-provider element runs as the event bubbles toward React's delegated root, before React invokes the editor handler. The provider sees defaultPrevented as false and moves focus out of the editor anyway.
- evidence: read
- severity: medium
- size: function
- cause: native ancestor listener runs before delegated React handlers
- confidence: sure

## A zero-width selected pane keeps the layout's only pane tab stop
- where: src/react/focus/FocusProvider.tsx:233 (FocusProvider)
- scenario: Focus a strip pane whose minimum width is zero, then drag its seam to exactly zero without hiding it. The strip still emits a placement and Container keeps the wrapper mounted, so the provider leaves it as the tab entry. Navigable leaves already excludes the zero-width pane, but Tab still enters that pane instead of an on-screen sibling.
- evidence: read
- severity: medium
- size: function
- cause: a mounted wrapper substitutes for a navigable rectangle outside the preview case
- confidence: sure

## Reveal arming uses the old scale after a view changes mid-drag
- where: src/react/RevealHandle.tsx:87 (RevealHandle.step)
- scenario: Begin dragging a reveal handle in a fitted container at scale 1. Resize its frame, or update the host's view, so the same handle is now at scale 2 while the pointer remains down. A subsequent 24 screen pixels is counted as 24 layout pixels and arms a 24px threshold, even though the handle traveled only 12 layout pixels at the new scale.
- evidence: read
- severity: low
- size: function
- cause: pointer deltas use a scale captured only on pointerdown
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
