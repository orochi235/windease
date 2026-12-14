## A second touch can supply the movement that reveals a pane
- where: src/react/RevealHandle.tsx:168 (RevealHandle)
- scenario: Hold one finger on a reveal handle, then put a second finger on the same handle farther along the opening axis. The second press replaces the tracked coordinates and release listener, but movement from the first captured pointer still updates the same travel. Lifting the second finger can reveal the pane although neither finger dragged far enough on its own. Each gesture should use one pointer's coordinates throughout.
- evidence: read
- severity: medium
- size: function
- cause: pointer movement has no owner check and pointerdown replaces the active gesture
- confidence: sure

## A right-button drag can reveal a hidden pane
- where: src/react/RevealHandle.tsx:129 (RevealHandle)
- scenario: Drag a hidden pane's reveal handle past its threshold with the mouse's secondary button. Pointerdown begins a gesture and the matching window pointerup commits it. Secondary-button input should leave the pane hidden.
- evidence: read
- severity: low
- size: line
- cause: missing primary-button guard
- confidence: sure

## Workspace throws during server rendering
- where: src/react/Workspace.tsx:159 (Workspace)
- scenario: Render a page containing a Workspace under its Store provider with React's server renderer. React throws because useSyncExternalStore lacks its server snapshot callback. The arrangement snapshot depends only on the store and registered IDs, so Workspace can render its initial markup before DOM measurement.
- evidence: read
- severity: medium
- size: line
- cause: missing getServerSnapshot
- confidence: sure

## A CSS-only position change can leave Workspace seams in the old location
- where: src/react/Workspace.tsx:196 (Workspace)
- scenario: Use a fixed-size workspace with fixed-size roots and a responsive stylesheet that changes flex alignment at a viewport breakpoint. Resize across that breakpoint. The roots move without changing observed dimensions or triggering a React commit, so the seam stays at the old coordinates until something else causes measurement.
- evidence: read
- severity: medium
- size: function
- cause: measurement only follows React commits and box resize notifications
- confidence: sure

## The affordance ordering cache retains every historical handle ID
- where: src/react/affordances.tsx:110 (AffordanceLayer)
- scenario: Leave a desktop container mounted as its host opens and closes windows with fresh IDs. Each title, resize edge and control adds a cache entry that stays after its handle disappears. The map grows with the total number of windows ever opened, even if the layer is disabled, and should discard obsolete IDs.
- evidence: read
- severity: medium
- size: function
- cause: first-seen map has no eviction
- confidence: sure

## An icon restore button can intercept clicks through the first desktop window
- where: src/react/affordances.tsx:190 (ClickAffordance)
- scenario: Use desktop with an inner icon layout and minimize controls. Minimize one window to an icon and overlap its restore button with the body of the bottom visible window. The icon is at depth 0 and the window at depth 1, but the restore button is promoted to depth 1 and rendered after the window. A click on the visible window can restore the covered icon.
- evidence: read
- severity: medium
- size: function
- cause: click controls at depth zero inherit a positive overlay depth
- confidence: sure

## Overlapped floating title grips remain interactive above the covering pane
- where: src/react/affordance-hit.ts:74 (hitArea)
- scenario: Overlap two normal floating panes so the front pane's body covers the back pane's title. Normal floating panes both have depth 1 and stack by order. The back pane's grip is also depth 1 but renders after both panes, so dragging the visible body can move the covered pane.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/Container.tsx
- size: design
- cause: separate overlay cannot preserve interleaved ordering at equal depth
- confidence: sure

## Pressing a stale handle can throw before its guarded dispatch
- where: src/react/affordance-hit.ts:21 (raiseOnPress)
- scenario: With a store configured with a notifyMs publication window, remove a desktop pane whose parent uses click raising and click its old control before the deletion publishes. The helper gets the removed pane's published membership and calls store.raise, which requires the pane in truth and throws. The control should ignore the obsolete press.
- evidence: read
- severity: medium
- size: function
- cause: published membership used to guard a truth mutation
- confidence: sure

## A second activation can throw while a revealed pane still looks hidden
- where: src/react/RevealHandle.tsx:183 (RevealHandle)
- scenario: Configure a lifecycle publication dwell for showing a pane, hide a pane through a Workspace seam, and press Enter twice on its reveal handle before the show publishes. The first press makes the pane visible in truth; the still-rendered handle calls showNode again, which rejects the visible-to-visible transition. The second press should be harmless. The pointer path reaches the same unguarded commit.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: reveal commits without checking the target's current lifecycle
- confidence: sure

## Ending one touch clears Workspace's dragging state while another seam is still held
- where: src/react/Workspace.tsx:210 (Workspace)
- scenario: With two visible seams, drag one with each finger and release the first finger. Its handle reports null and Workspace removes data-workspace-dragging and clears the resize gesture context, although the other handle is still receiving pointer movement. The active state should persist until the final drag ends.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: design
- cause: unconditional clear with no identity for the ending handle
- confidence: sure

## An explicit focus request is dropped when the newly focused wrapper has not mounted
- where: src/react/focus/FocusProvider.tsx:155 (FocusProvider)
- scenario: From a button outside the layout, call showNode on a hidden pane and immediately call focusNode on it. The subscription sees the changed focused ID before React commits the wrapper. The adapter finds nothing, and because the caret was outside the layout the provider schedules no post-commit retry. The model updates while keyboard focus remains on the external button.
- evidence: read
- severity: medium
- size: function
- cause: post-commit presentation is gated only on prior DOM focus ownership
- confidence: sure

## Clearing model focus leaves the keyboard on a pane whose navigation no longer works
- where: src/react/focus/domFocusAdapter.ts:25 (createDomFocusAdapter)
- scenario: Focus a pane wrapper and call store.blurAll from the host. The provider presents null, which leaves the wrapper focused. Now arrows and F6 are ignored because FocusProvider finds no focused ID, while the user still sees the caret on that wrapper. Clearing model focus should also clear the layout's DOM focus.
- evidence: read
- severity: medium
- size: function
- cause: adapter treats a null presentation as a no-op
- confidence: sure

## An imperative blur can be undone by an unrelated store change
- where: src/react/focus/FocusProvider.tsx:125 (FocusProvider)
- scenario: Focus a pane, then call blur() on its focused element to dismiss an editing state. The focusout has no related target and there was no outside pointer press, so caret ownership remains true. A later metadata update re-focuses the pane despite the explicit blur. Caret recovery should be limited to the layout change that displaced it.
- evidence: read
- severity: medium
- size: function
- cause: null-target focusout without a pointer press is always treated as layout detachment
- confidence: sure

## A flow pane's published geometry can survive its removal
- where: src/react/focus/useFlowGeometry.ts:37 (useFlowGeometry)
- scenario: Hide a child under a flow Container. The store still lists the same child IDs but the DOM wrapper disappears. The next measurement overwrites the list of recorded children without deleting the hidden child's rect. Later unregistering the child also leaves that rect behind because cleanup no longer knows its ID. Repeating this with fresh IDs grows the registry for the lifetime of its provider.
- evidence: read
- severity: medium
- size: function
- cause: the list of owned geometry entries is reset before disappeared entries are removed
- confidence: sure

## Flow geometry stays at the old position after scrolling the flow box
- where: src/react/focus/useFlowGeometry.ts:53 (useFlowGeometry)
- scenario: Give a flow container a fixed-height overflow scroller and scroll its panes before using a directional navigation key across containers. Its children shift inside the box, while the box's own origin and all observed dimensions stay the same. The registry still scores panes at their pre-scroll positions.
- evidence: read
- severity: medium
- size: function
- cause: measurements do not subscribe to scroll
- confidence: sure

## The DOM focus adapter rejects wrappers rendered into a same-origin iframe
- where: src/react/focus/domFocusAdapter.ts:27 (createDomFocusAdapter)
- scenario: Render a layout into a same-origin iframe using a portal and call store.focusNode from the host. The queried wrapper belongs to the iframe's HTMLElement realm and fails the host window's instanceof check, so it never receives focus. The adapter also reads the host document's activeElement instead of the wrapper document's.
- evidence: read
- severity: low
- size: function
- cause: global DOM constructor and document used for an element from another document
- confidence: sure

## Workspace zoom can leave the only pane tab stop in a hidden root
- where: src/react/Workspace.tsx:286 (WorkspaceRoot)
- scenario: Put two Workspace roots containing placed, focusable panes under the keyboard providers and focus a pane in the first root. Zoom the second root. Workspace hides the first root with display:none but leaves its pane model-focused, so the visible root's wrappers all remain at tabIndex -1. The visible layout should remain reachable by Tab.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: workspace withholding changes DOM visibility without updating the roving tab stop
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
