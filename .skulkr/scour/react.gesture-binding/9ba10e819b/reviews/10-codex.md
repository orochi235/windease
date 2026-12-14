## Workspace seams can stay rendered after a root is moved into a container
- where: src/react/Workspace.tsx:131 (arrangementKey)
- scenario: Keep two WorkspaceRoot wrappers mounted and call moveNode to dock one registered root into a container. If its measured wrapper and other watched fields stay the same, the snapshot does not change and the old seam stays rendered. Drag dispatch already rejects the seam because one endpoint now has membership.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: line
- cause: arrangement snapshot omits membership
- confidence: sure

## Zoom collapses a workspace whose height comes from its roots
- where: src/react/Workspace.tsx:313 (WorkspaceRoot)
- scenario: Put two fixed-height root boxes in a natural-height flex row, then set zoom to either root. The selected root becomes absolutely positioned and the other becomes display:none, so the workspace loses its in-flow height and the selected root fills a zero-height box. The selected root should occupy the workspace that the row previously established.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/styles.css
- size: design
- cause: zoom takes every root out of normal flow
- confidence: sure

## A scrolled sticky handle discards the resize write set
- where: src/react/affordances.tsx:188 (AffordanceLayer)
- scenario: Drag a sticky strip seam after scrolling it away from its original coordinate, then overshoot to hide a pane. AffordanceHandle supplies its write set, but both branches of dispatchAtTrack drop it. The drag still resizes panes, while bury receives an empty set and restores none of their pre-drag sizes. Revealing the pane brings it back with the dragged sizes.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: coordinate adapter drops the second dispatch argument
- confidence: sure

## Pressing a tiled strip separator reorders the panes and can remove the separator
- where: src/react/affordance-hit.ts:22 (raiseOnPress)
- scenario: Set raise:'click' on a filled horizontal strip with panes A and B. Press the separator between them. The binding treats the separator's childId A as a stacked window, raises it to the end, and changes the order to B,A. The pressed separator belongs to the leading pane, so it disappears before the resize can proceed as drawn.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts
- size: function
- cause: child ownership is mistaken for a stacking affordance
- confidence: sure

## A reveal can commit after the host freezes the seam
- where: src/react/RevealHandle.tsx:64 (RevealHandle)
- scenario: Arm the reveal of a hidden strip pane, then have a host pointerup capture handler registered earlier set lock.arrange on the strip. The window release handler still sees the rendered button and calls commitReveal, which checks only that the pane is hidden. The pane shows despite the arrangement lock already being in force. The same window exists for a workspace resize lock on the visible root beside a reveal.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx, src/react/affordances.tsx, src/react/Workspace.tsx, src/workspace.ts
- size: design
- cause: reveal bypasses live affordance permission checks
- confidence: sure

## FocusProvider takes F6 before React content can consume it
- where: src/react/focus/FocusProvider.tsx:255 (FocusProvider)
- scenario: Render a React editor inside a focused pane and bind F6 in the editor's onKeyDown with preventDefault. The native bubbling listener on the focus wrapper runs before React's delegated bubble listener at the root, so it changes to the next pane before the editor can consume the event. The existing native addEventListener test runs the inner handler first and does not cover React content.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: native ancestor listener precedes delegated React handlers
- confidence: sure

## The first keyboard resize takes focus off the separator
- where: src/react/focus/FocusProvider.tsx:187 (FocusProvider)
- scenario: Focus a pane, then Tab to a strip separator or a workspace seam. Press an arrow that changes a size. The seam is inside the focus provider but outside the focused pane's data-node wrapper, so the store notification runs adapter.present with the unchanged selection and focuses the pane. The next arrow navigates the pane instead of continuing the resize.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: unchanged store selection overrides a live in-layout control
- confidence: sure

## Model focus restoration can eject the caret from content in a nested group
- where: src/react/focus/domFocusAdapter.ts:57 (createDomFocusAdapter)
- scenario: Focus an input inside a nonfocusable group nested under a focusable recursive panel. FocusProvider walks past the group and assigns model focus to the panel. On that notification or the next store update, present compares only the input's closest data-node, which is the group, and focuses the panel wrapper instead of preserving the input caret.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focus adoption and presentation disagree on ancestor ownership
- confidence: sure

## Flow observers stay on the old element after a fitted frame is added
- where: src/react/focus/useFlowGeometry.ts:66 (useFlowGeometry)
- scenario: Toggle a flow Container with a viewport from no fit to fit, with the same effective view at the time of the toggle. Container adds a frame and replaces the measured div while keeping the ref object and effect inputs. A later DOM-only size or child-list change under the new element does not trigger its observers, so registry subscribers can keep stale pane geometry until a manual refresh or another qualifying render.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: observer binding follows the ref object instead of its element
- confidence: sure

## A pane resized to zero keeps the only pane tab stop
- where: src/react/focus/FocusProvider.tsx:235 (FocusProvider)
- scenario: Focus one of two strip panes, then drag it to zero width using a neighbor seam without burying it. The layout still publishes its wrapper and the registry excludes it from navigableLeaves by size. FocusProvider nonetheless preserves its tab stop because the wrapper exists and is outside a withheld workspace root. The other visible pane gets no entry tab stop.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: the drag-preview exception also accepts zero-size panes outside previews
- confidence: sure

## Flow geometry ignores position changes from a child's own React commit
- where: src/react/focus/useFlowGeometry.ts:86 (useFlowGeometry)
- scenario: In a CSS flow Zone, let a Panel change its own class from a local state update so that relative positioning moves its wrapper without changing its width or height. The Zone need not commit, ResizeObserver sees unchanged sizes, and MutationObserver listens only for child-list changes. A consumer reading the geometry source still gets the old position until another measurement, such as a keyboard refresh.
- evidence: read
- severity: low
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: observation omits attribute changes that move a box
- confidence: sure

## A workspace seam stays behind when its roots scroll inside a nested scroller
- where: src/react/Workspace.tsx:230 (Workspace)
- scenario: Put two side-by-side WorkspaceRoot boxes inside a horizontally scrollable child of Workspace, as allowed for nested roots. Scroll that child. The root boxes move relative to Workspace, but no box resizes and no React commit is required. The seam, drawn in the workspace rather than the scroller, remains at the old screen position.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: measurements have resize and render triggers but no descendant scroll trigger
- confidence: sure

## A standalone click affordance ignores its supplied label
- where: src/react/affordances.tsx:50 (affordanceLabel)
- scenario: A custom strategy emits a container-wide click affordance with label:'Reset layout' and no childId or affects. The default renderer puts an empty button over the visible control, but affordanceLabel returns undefined before reading label. Assistive technology gets an unnamed button despite the strategy supplying its action text.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: line
- cause: the no-subject branch drops the action label
- confidence: sure

## F6 cannot enter the pane cycle from a control before any pane is selected
- where: src/react/focus/FocusProvider.tsx:257 (FocusProvider)
- scenario: Open a layout with no model focus and click its page selector, which is a focusable affordance outside any pane wrapper. Press F6 while that button holds focus. The handler returns before reaching the F6 case because focusedId is null, even though there are visible candidates and the documented F6 binding works anywhere in the layout.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: navigation requires a selected pane before identifying the intent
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

<!-- done: 13 findings, files read: 8 -->
