## Keyboard reveal can keep a focus retry alive for a hidden descendant
- where: src/react/RevealHandle.tsx:64 (hasFocusCapability)
- scenario: Reveal a hidden group whose only focusable panel is independently hidden. The group shows, but revealedFocusTarget cannot return that panel and hasFocusCapability still returns true. The retry retains its store subscription, mutation observer and global listeners after the reveal button unmounts, until unrelated interaction or a later state change cancels it. The reveal should settle once the shown subtree has no eligible focus target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capability check ignores effective visibility
- confidence: sure

## A workspace seam can vanish when one root lives inside a fixed frame
- where: src/react/Workspace.tsx:320 (measure)
- scenario: Put a normal-flow WorkspaceRoot inside a viewport-fixed frame nested below an intermediate overflow-hidden wrapper, with the adjacent root at the fixed frame's edge. The fixed frame escapes that wrapper's overflow clip, so the root is visible, but measure intersects the root's seam clip with the wrapper anyway. A seam at the visible edge can have no hit area. Clipping must follow the containing blocks of the intervening positioned frames.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow escape is tracked for the root's positioning only
- confidence: likely

## Custom controls can finish an old press on a replacement pane
- where: src/react/affordances.tsx:297 (AffordanceLayer)
- scenario: A custom desktop close button saves dispatch at pointerdown and invokes it at pointerup. While pressed, the host replaces the window with a new node using the same ID in one transaction. The store, parent, strategy and affordance ID all stay the same, so the callback stays live and dispatches Close for the new window. A release must remain tied to the node that received the press, as the built-in click control checks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom binding omits the affordance target lifecycle
- confidence: sure

## Redirecting DOM focus during presentation leaves the store on the wrong pane
- where: src/react/focus/domFocusAdapter.ts:210 (createDomFocusAdapter)
- scenario: An app focuses pane A via the store, and A's onFocus immediately delegates focus to a control in pane B. Both focusin events occur during wrapper.focus(), so FocusProvider suppresses the event for B along with A's. The caret ends up in B while the model and roving tab stop remain on A. The adapter should suppress its own write and allow the independent redirect to select B.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focus suppression covers every synchronous focus event
- confidence: sure

## A flow container keeps listening to its former scroller after slot reassignment
- where: src/react/focus/useFlowGeometry.ts:169 (useFlowGeometry)
- scenario: A flow container is assigned to one of two slots in a web component, with each slot inside a different scroll box. Change the container's slot attribute without remounting it, then scroll the new box. The hook's captured ancestors are still the old ones, and the new ancestor's scroll does not pass through the container. Published child geometry stays at the old offset until an unrelated refresh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: composed ancestor listeners are bound once per element
- confidence: sure

## Sticky placement slots publish their pre-stick position
- where: src/react/focus/placement-scroll.ts:19 (placementScroll)
- scenario: In a custom placement surface, put CSS position: sticky and top: 0 on the data-placement-box element itself. Once its scroller reaches the sticky threshold, the DOM slot stops moving, but placementScroll reports ordinary scroll displacement and no stickyY. The geometry publisher consequently keeps moving the pane's rectangle up instead of using its measured sticky position. The same styling on an extra wrapper is detected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sticky checks start at the slot's parent
- confidence: sure

## A reveal drag can stay active after the primary mouse button is released
- where: src/react/RevealHandle.tsx:394 (RevealHandle)
- scenario: Start a reveal drag where pointer capture fails, leave the browser viewport, release outside it without switching window focus, then move back into the page. No pointerup or blur reached the registered window. Returning mouse moves with buttons equal to zero still advance and arm the gesture, and the workspace keeps its dragging state until a subsequent press or cancellation. The first move showing the initiating button is up should end the abandoned drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointermove checks identity without checking the held button
- confidence: likely

## Arrow navigation can start from a pane the user has never focused in the DOM
- where: src/react/focus/FocusProvider.tsx:451 (onKeyDown)
- scenario: With focus publication throttled, caret and published focus are still on the left pane while an imperative focusNode call has selected the right pane in truth. Press ArrowRight from the left wrapper before publication. Navigation uses the right pane as the origin and either stops at the edge or jumps a pane further. A key from the visible left wrapper should navigate from that wrapper, or defer until the selection and its presentation agree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: navigation starts from truth and scores published geometry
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

<!-- done: 8 findings, files read: 9 -->
