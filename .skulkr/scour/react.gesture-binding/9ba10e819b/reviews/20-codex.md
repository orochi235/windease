## A strip registered under an alias can reorder its panes when a seam is pressed
- where: src/react/affordance-hit.ts:28 (raiseOnPress)
- scenario: Register a strip strategy under a custom strategy key, enable click raising, and press the resize handle on a pane independently sized in a scrolling strip. The handle has bounds, a childId, and only one affected pane. The literal strategy ID check misses the strip and raises the pane, so the pane and its seam move before the first drag delta instead of staying in their slots.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout-types.ts
- size: design
- cause: seam raise suppression depends on registration names
- confidence: likely

## Zoom preserves a root's positioning transform after replacing its layout
- where: src/react/Workspace.tsx:437 (WorkspaceRoot)
- scenario: Position a workspace root with an inline translateX transform, then zoom it. The zoom frame sets the origin and extent to the workspace's padding box, but the root still translates away from that origin and leaves an uncovered strip. Unzoomed positioning should stop affecting the zoomed frame.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: transformed root is positioned using untransformed frame coordinates
- confidence: sure

## Zoom replaces the workspace's existing CSS containment
- where: src/react/Workspace.tsx:360 (Workspace)
- scenario: Give a workspace contain: 'layout paint' and zoom a root with overflowing content. While zoomed, the style object replaces both containment modes with size containment, allowing content that was clipped by paint containment to paint outside the workspace and removing the host's layout containment.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: size containment overwrites authored containment
- confidence: sure

## Zoom can restore an outdated intrinsic workspace size
- where: src/react/Workspace.tsx:265 (Workspace)
- scenario: An auto-height workspace contains fixed-size roots and a host toolbar below them. The toolbar expands without rerendering Workspace, changing its height while leaving every root rect identical. ResizeObserver runs, but remeasure returns the existing React state and the saved intrinsic height is never refreshed. Zoom then fixes the workspace at its earlier height instead of the height immediately before zoom.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: intrinsic footprint is captured only on React commits
- confidence: sure

## Clearing model focus can blur a control with no focusable pane owner
- where: src/react/focus/domFocusAdapter.ts:61 (createDomFocusAdapter.present)
- scenario: Focus a pane, then click a search input in a separate nonfocusable Zone's header, then run a command that calls store.blurAll(). The focus-in path leaves the input independent of pane focus, but the null presentation path blurs it solely because the Zone carries data-node. Clearing the pane selection should leave the search caret where the user put it.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: line
- cause: clearing focus uses a broader ownership test than setting it
- confidence: sure

## Nested focus providers can change or present each other's selection
- where: src/react/focus/FocusProvider.tsx:94 (FocusProvider)
- scenario: Embed a second Provider and FocusProvider in a pane, with an independent store that also has a pane named editor. Focusing the inner editor bubbles a native focusin to the outer provider, which treats the inner editor's data-node as its own. An outer model focus request can likewise pick the inner editor when it is the first matching wrapper in DOM order. Each store's focus binding should use only its own provider's wrappers.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: design
- cause: DOM searches and listeners cross nested focus provider boundaries
- confidence: sure

## A host control can lose focus after the original pane disappears
- where: src/react/focus/FocusProvider.tsx:197 (FocusProvider)
- scenario: Focus a control in a pane, reparent the pane so its focused DOM element is removed, and focus a separate host control outside FocusProvider from the same commit. The removal path deliberately retains caretOurs and the host control's focusin is outside the listener. The pending presentation or the next unrelated store change can focus the remounted pane over the host control. Restoring a displaced caret should respect the new active element.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: restoration trusts remembered ownership after external focus changes
- confidence: likely

## Flow geometry drops a placed preset shell's inset
- where: src/react/focus/useFlowGeometry.ts:47 (useFlowGeometry)
- scenario: Render a flow Zone inside a placed Zone and give the inner Zone a left margin. Its shell carries data-node and is the measured element, while its outer AbsoluteWrapper carries data-placement-box and owns the placed slot. The lookup finds the shell itself, then subtracts its left edge from each child measurement and adds the slot origin. Every reported child loses the shell's margin, which can change the winner in directional navigation.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: flow composition looks up the measured shell instead of its placement box
- confidence: sure

## Scrolling an ancestor leaves root flow geometry stale for external consumers
- where: src/react/focus/useFlowGeometry.ts:75 (useFlowGeometry)
- scenario: Put a root flow Container inside a scrollable dashboard column and scroll that column. The flow children's screen rects move without a resize or a mutation inside the container. The scroll listener on the container cannot see its ancestor's scroll, so a host calling the documented useGeometrySource().rectOf() sees the old positions until a refresh or unrelated render.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: the scroll listener observes descendants only
- confidence: sure

## A reveal drag changes units when its captured button becomes covered
- where: src/react/RevealHandle.tsx:95 (RevealHandle.step)
- scenario: Start dragging a reveal in a container shown at 2x, then scroll a frozen pane over the handle before releasing. AffordanceLayer reduces the captured button's width and height to zero. elementScale now returns 1 for the boxless button, so each remaining screen pixel is counted as a full layout pixel and the pane can reveal before the pointer has traveled the configured threshold.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: function
- cause: the drag measures layout scale from a hit box that can vanish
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
