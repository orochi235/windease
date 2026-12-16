## Keyboard reveal can select a descendant while its workspace root is still hidden
- where: src/react/RevealHandle.tsx:42 (focusRevealed)
- scenario: Activate a workspace reveal button with Enter when the hidden root contains a mounted focusable panel. Showing the root updates store truth immediately, while its WorkspaceRoot still has display:none until React commits. Finding the mounted wrapper counts as focus success and skips the retry. If the focus adapter runs before the root paints, its focus call cannot move the caret, and removing the reveal button can leave focus on the body. Focus should wait for the reappearing wrapper to be usable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper existence stands in for DOM visibility
- confidence: likely

## Workspace zoom rounds away fractional intrinsic space
- where: src/react/Workspace.tsx:439 (Workspace remeasure)
- scenario: Zoom a root in an auto-height workspace whose children give it an intrinsic height of 100.5px. The workspace saves integer offsetHeight and later uses the rounded result as containIntrinsicSize once its children leave normal flow. The workspace changes height when zoomed and can shift neighboring content. It should preserve the original fractional intrinsic dimensions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rounded border-box measurement used as intrinsic size
- confidence: sure

## Mirrored desktop resize padding extends into the window
- where: src/react/affordance-hit.ts:81 (hitArea)
- scenario: Render a desktop as the icon layer of another desktop with iconFrom set to top-right. An inner west resize affordance is drawn on the east edge by flipAffordance, which preserves its ID. hitArea reads the original west edge from that ID and pads toward the interior, leaving a press just outside the displayed east edge unable to grab it. The hit padding should follow the displayed edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: desktop hit padding reads edge direction from an unmirrored ID
- confidence: sure

## Focus changes between panes in the same shadow root can bypass the store
- where: src/react/focus/FocusProvider.tsx:112 (FocusProvider)
- scenario: Portal two focusable panes into the same open shadow root under the focus provider, then move focus from one wrapper to the other. Both ends of the move retarget to the same shadow host for listeners outside the shadow, so the wrapper's focusin listener does not see the internal transition. The DOM caret changes pane while the store selection and roving tab stop stay on the previous pane.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus tracking listens outside shared shadow boundaries
- confidence: sure

## Workspace zoom remains clipped by the zoomed root's original scroller
- where: src/react/Workspace.tsx:626 (WorkspaceRoot)
- scenario: Place a workspace root in a smaller positioned frame with overflow:auto, then zoom it. measureZoomFrame computes a box for the whole workspace and WorkspaceRoot applies it while the root stays an absolute child of that frame. The same frame clips the zoomed root to its own scrollport, even though the other workspace roots disappear. The zoomed root should be visible throughout the workspace's padding box.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: zoom keeps the clipped ancestor as its containing block
- confidence: sure

## A workspace seam can jump when the workspace itself is horizontally scrolled
- where: src/react/Workspace.tsx:247 (measure)
- scenario: Give Workspace overflow:auto and two flex roots whose combined width exceeds it. Scroll until the inter-root seam is visible while the sized root is partly off the left edge. measure clips that root to the workspace budget, and dispatchWorkspaceSeam uses the clipped width as the initial size when the root has no saved size. An 8px movement can write 8px more than the visible fragment and shrink the actual root. The first resize should start at the full root width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visible intersection reused as starting size
- confidence: sure

## Slotted pane wrappers can receive focus but cannot be found for presentation
- where: src/react/focus/domFocusAdapter.ts:26 (findInFocusScope)
- scenario: Put the focus provider inside an open shadow root and arrange a React portal so a pane's light-DOM wrapper is assigned to a slot under that provider. focusOwner follows assignedSlot and recognizes the pane, but findInFocusScope only queries descendants and their shadow roots. A store-driven focus move cannot find the same wrapper that an actual focus event recognized.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wrapper lookup omits assigned slot elements
- confidence: sure

## A modified arrow shortcut can move or rearrange a focused pane
- where: src/react/focus/FocusProvider.tsx:334 (FocusProvider onKeyDown)
- scenario: With a pane wrapper focused and a pane to its left, press Alt+Left in a browser that uses it for Back. The handler resolves a plain left move and prevents the browser default when there is a destination. Shift combined with Alt, Control, or Meta can also enter the Shift+arrow rearrangement path. The binding should reserve these operations for their supported key combinations.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: modifier keys omitted from navigation matching
- confidence: sure

## Replacing a custom workspace seam can leave the old pane marked as armed
- where: src/react/affordances.tsx:224 (AffordanceLayer)
- scenario: Use the function-form workspace renderer and call onArm with a victim during a drag. While held, change the seam between those same endpoints from sizes:'before' to sizes:'after'. The gesture key changes and replaces the renderer instance, but the layer retains its reported victim because it checks only the public affordance ID, which is unchanged. A renderer that only reports arm changes from its event handlers leaves the old pane marked after the gesture is gone. Armed state should expire with the same keyed instance as active state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arm cleanup uses a different identity from the rendered handle
- confidence: sure

## A CSS-hidden placed pane can take the layout's only tab stop
- where: src/react/focus/FocusProvider.tsx:52 (visibleFocusWrapper)
- scenario: Give the first pane of a placed layout a class that hides it with display:none at a narrow breakpoint. Its store lifecycle and strategy placement remain valid, and the wrapper lookup only checks workspace hidden and withheld markers. With no model focus, the provider gives that wrapper tabIndex 0, leaving the visible panes skipped by Tab. F6 can likewise choose the hidden wrapper and advance model focus without moving the caret.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus eligibility treats a matching DOM wrapper as visible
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

<!-- done: 10 findings, files read: 9 -->
