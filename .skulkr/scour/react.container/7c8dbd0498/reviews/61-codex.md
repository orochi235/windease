## An unbounded strip gutter exposes an accessibility maximum of 100
- where: src/react/AffordanceHandle.tsx:1041 (AffordanceHandle)
- scenario: In a scroll-overflow strip, grow an uncapped pane past 100px with an unbounded seam. The focusable separator reports the current size in pixels but omits aria-valuemax, so the implicit maximum is 100 and the reported current value is outside the accessibility range.
- evidence: read
- severity: low
- size: design
- cause: omitted maximum on an unbounded pixel range
- confidence: sure

## Keyboard pushes at a workspace clamp are lost while publication is pending
- where: src/react/AffordanceHandle.tsx:555 (AffordanceHandle.advanceBury)
- scenario: Use a throttled Store with a hide-enabled Workspace seam. Press Home to reach the sidebar's minimum, then press the shrinking arrow enough times to arm a hide before the notification window ends. The workspace dispatcher already clamps each step against the new truth, but keyboard bury tracking keeps subtracting the old distance to the clamp from every key. The sidebar stays unarmed when the user presses Enter. This uses live keyboard events against a deliberately delayed publication, whereas the ruled-out case concerns successive pointer samples against a synchronously invalidated container host.
- evidence: read
- severity: medium
- size: function
- cause: keyboard overshoot reads published bounds instead of live pre-step bounds
- confidence: sure

## A late custom-element upgrade leaves child order in light-DOM order
- where: src/react/ParentContext.tsx:333 (useChildRegistry.bind)
- scenario: Render two panes in light-DOM order under a custom element inside a Zone, then load and define the element after mount. Its constructor attaches an open shadow root with named slots that draw the panes in reverse order. The registry bound before the root existed. Attaching the root produces no child-list mutation under the Zone, mutations inside the new root are unobserved, and its slotchange events stay inside the root. The Zone keeps the old order until some unrelated update runs discovery again, even though the open root exposes the new order.
- evidence: read
- severity: low
- size: design
- cause: shadow-root discovery depends on mutations in already observed trees
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 3 findings, files read: 6 -->
