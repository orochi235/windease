## Hit padding can cover a neighboring reveal handle's entire drawn band
- where: src/react/RevealHandle.tsx:220 (RevealHandle)
- scenario: Hide two trailing panes in a full horizontal strip with neighbor resize and overshoot hide. The strategy places their 4px reveal bands side by side with direction -1. With the default 4px hit pad, the later button extends left across the earlier button's entire hit region within the strip except for the earlier button's own overflow padding. A press on the first pane's drawn band starts revealing the second pane. Each drawn band should belong to its own button.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/affordance-hit.ts
- size: function
- cause: one-sided hit padding overlaps adjacent reveal bands at equal depth
- confidence: sure

## Inline root margins leave gaps around a zoomed workspace root
- where: src/react/Workspace.tsx:315 (WorkspaceRoot)
- scenario: Pass style={{ margin: 12 }} to inset a root in the ordinary workspace, then zoom it. The zoom rule sets absolute positioning and inset 0, but the retained margins leave 12px of empty space on each side. The zoomed root should fill the workspace as the zoom prop promises.
- evidence: read
- severity: low
- fix: src/react/styles.css
- size: line
- cause: zoom filtering omits margins from the absolute box geometry
- confidence: sure

## Removing a custom affordance can leave its pane marked for bury
- where: src/react/affordances.tsx:157 (AffordanceLayer)
- scenario: A function-form workspace seam calls onArm(sideId), then the host removes that seam from the seams prop during the press. The layer keeps the removed ID in armedVictims and the root retains data-bury-armed. Even after another handle arms and clears, the old victim is published again. Removing the handle should clear its mark.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom arm entries are retained after their handle disappears
- confidence: sure

## Perpendicular arrows on focused separators never navigate
- where: src/react/focus/FocusProvider.tsx:297 (onKeyDown)
- scenario: In a column containing two horizontal strips, focus a vertical gutter in the upper strip and press ArrowDown. The gutter leaves up/down to pane navigation, but the provider tests for horizontal orientation for up/down, so the caret stays at the gutter. Up/down should navigate from a vertical gutter and left/right should navigate from a horizontal one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: comparison selects the gutter's resize axis instead of its perpendicular axis
- confidence: sure

## The native key listener acts before React content can consume F6
- where: src/react/focus/FocusProvider.tsx:311 (FocusProvider)
- scenario: An input inside a focused pane handles F6 in its React onKeyDown and calls preventDefault. The event bubbles through the provider's native listener before reaching the React root that dispatches the input handler, so the store has already focused a different pane. The provider's default-prevention check should honor the input handler.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native listener runs below React's delegated keyboard listener
- confidence: sure

## Keyboard reparenting can move a pane into a workspace root hidden by zoom
- where: src/react/focus/FocusProvider.tsx:284 (onKeyDown)
- scenario: Configure navigationPolicy to direct Right from pane A to pane B in a second workspace root, then zoom A's root. Workspace withholding leaves B's store lifecycle visible, so the policy still passes validation. ArrowRight rejects B using its withheld DOM ancestor, while Shift+ArrowRight accepts the move plan and reparents A into that same out-of-view root. Both keys should reject the unavailable target.
- evidence: read
- severity: medium
- fix: src/move.ts
- size: function
- cause: the reparenting branch skips the DOM visibility check used for navigation
- confidence: sure

## F6 from a gutter cannot enter a layout that has no selected pane
- where: src/react/focus/FocusProvider.tsx:257 (onKeyDown)
- scenario: Tab from outside a workspace into one of its independent seam buttons before any pane has focus, then press F6. The provider returns immediately because focusedId is null, despite having navigable panes and a roving entry ID. F6 is documented to cycle from anywhere in the layout and should enter the pane ring from this point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the provider requires a selected pane before considering the cycle command
- confidence: sure

## Moving DOM focus back before a throttled publish loses the user's selection
- where: src/react/focus/FocusProvider.tsx:96 (focusFrom)
- scenario: Start with pane A focused and published in a Store with notifyMs. During one notification window, the host focuses an input in B and then an input in A. The first focusin changes truth to B. The second compares against published A and skips the write. The next publish selects B and can move the caret out of the input the host last focused in A.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: DOM-to-store reconciliation compares against delayed published focus
- confidence: sure

## Clearing model focus leaves a focusable SVG control focused
- where: src/react/focus/domFocusAdapter.ts:48 (createDomFocusAdapter.present)
- scenario: Focus an SVG element with tabIndex inside pane content, then call store.blurAll(). The pane focus is cleared in the store, but the SVG control remains the active element because the adapter only blurs HTMLElement instances. It should clear focus within the pane as it does for an HTML input.
- evidence: read
- severity: low
- fix:
- size: line
- cause: blur is restricted to HTML elements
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

<!-- done: 9 findings, files read: 8 -->
