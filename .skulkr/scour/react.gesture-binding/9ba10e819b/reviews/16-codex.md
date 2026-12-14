## A strip reveal can commit after the parent has been arrange-locked
- where: src/react/affordances.tsx:275 (AffordanceLayer)
- scenario: Arm a strip reveal, then enable the parent's arrange lock before React removes the handle (for example, in a window capture listener on pointerup). Release still shows the pane because the commit guard checks only parent membership. The live arrange lock should refuse the release.
- evidence: read
- severity: medium
- size: line
- cause: missing live arrange-lock check
- confidence: sure

## Zoom freezes a responsive workspace at its old height
- where: src/react/Workspace.tsx:273 (Workspace)
- scenario: Give a workspace `height: 50vh`, zoom a root, then shrink the browser window. The held pre-zoom height becomes a pixel minimum that overrides the smaller current height, so the zoomed root overflows the intended workspace box. The responsive height should still govern a workspace with a definite CSS height.
- evidence: read
- severity: medium
- size: function
- cause: unconditional pre-zoom height floor
- confidence: sure

## A held reveal can show a pane in a replacement store
- where: src/react/RevealHandle.tsx:137 (RevealHandle)
- scenario: Arm a reveal, then swap the Provider's Store for a restored Store containing the same hidden pane ID and seam. React keeps the handle by its affordance ID, the geometry check accepts the unchanged kind, pane and direction, and release calls the latest commit against the replacement Store. The press should end when its originating Store is replaced.
- evidence: read
- severity: medium
- size: function
- cause: held gesture does not retain its Store identity
- confidence: sure

## A positioned wrapper confines a zoomed root to one part of the workspace
- where: src/react/Workspace.tsx:361 (WorkspaceRoot)
- scenario: Arrange the roots in a top row and a dock as in the Workspace story, with `position: relative` on the top row to anchor its own overlay. Zoom the main root. The absolute inset is relative to the row, so it cannot cover the workspace and its former dock area. The zoom box should use the workspace's own bounds.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: design
- cause: zoom depends on the nearest CSS containing block
- confidence: sure

## Border-only resizing can leave a workspace seam at its old position
- where: src/react/Workspace.tsx:252 (Workspace)
- scenario: In a fixed-size workspace, a content-box sidebar with fixed content width gains a border via `:focus-within`. Its measured border box grows and moves the main root, but the observer watches content boxes. If neither root's content size changes, no React commit or scroll is required and the seam stays at the old edge. Border-box size changes should trigger measurement.
- evidence: read
- severity: low
- size: line
- cause: observer box differs from measured box
- confidence: sure

## React content cannot consume F6 before pane cycling runs
- where: src/react/focus/FocusProvider.tsx:342 (FocusProvider)
- scenario: Put a React editor in a pane and handle F6 with `onKeyDown` calling `preventDefault()`. The provider's native bubble listener runs before React delegates the event to the editor, so the model already moves focus to another pane. The provider should respect the editor's cancellation.
- evidence: read
- severity: medium
- size: function
- cause: native key listener runs before descendant React handlers
- confidence: sure

## Delayed publication of DOM-originated focus can steal focus back
- where: src/react/focus/FocusProvider.tsx:189 (FocusProvider)
- scenario: Give the Store a focus dwell. Click pane B and then Tab to an external input before B's focus publishes. The initial click already focused B's DOM, but when its model focus publishes the subscriber treats it as a new explicit focus request and moves the caret from the input back to B. The publication should acknowledge the already handled DOM-originated selection.
- evidence: read
- severity: medium
- size: function
- cause: focus subscriber cannot distinguish DOM feedback from an imperative selection
- confidence: sure

## Pressing a grid span handle can move the cell before resizing starts
- where: src/react/affordance-hit.ts:29 (raiseOnPress)
- scenario: Enable `raise: 'click'` in an auto-placed grid with spare cells and span handles. Press the first pane's span handle. The handle has bounds and affects just one pane, so the guard lets `store.raise` move that pane to the end of child order, and the grid reflows before any drag movement. A span handle should resize its pane in the original cell.
- evidence: read
- severity: medium
- size: function
- cause: tile guard misses single-pane grid span handles
- confidence: sure

## Flow geometry loses a placed preset shell's visual offset
- where: src/react/focus/useFlowGeometry.ts:47 (useFlowGeometry)
- scenario: Put a flow Zone inside a placed strategy and give its shell `position: relative` with `left: 40`. The nearest matching `data-node` is the shell itself, so measuring subtracts the shell's shifted x and adds the parent's unshifted placement x. Its children publish 40 pixels left of their actual positions and can lose a directional navigation comparison. Compose the measurements against the parent placement wrapper so the shell's offset is retained.
- evidence: read
- severity: medium
- size: function
- cause: shell origin substituted for the placement slot
- confidence: sure

## A grid seam can lose its longest uncovered segment
- where: src/react/affordances.tsx:203 (AffordanceLayer)
- scenario: Scroll a 300px-tall column seam behind two separate x-sticky cells that cover y=100–110 and y=190–230. If those cells are visited in that order, the first clip drops y=0–100 and the second clip leaves y=110–190. The dropped 100px segment is actually the longest uncovered one and should remain grabbable. Reversing the iteration order selects that segment with the same geometry.
- evidence: read
- severity: low
- size: function
- cause: greedy clipping discards candidates before considering all covers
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

<!-- done: 10 findings, files read: 8 -->
