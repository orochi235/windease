## Move and corner-resize handles advertise button semantics without activation
- where: src/react/AffordanceHandle.tsx:650 (AffordanceHandle)
- scenario: Focus a desktop title-band or corner-resize handle with a keyboard or screen reader. It is announced as a button, but its travel handler only recognizes arrows and the element has no click action. Enter, Space and assistive-technology button activation do nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: button role on an arrow-key-only control
- confidence: sure

## Keyboard hide can restore pane sizes from before a separate host resize
- where: src/react/AffordanceHandle.tsx:300 (AffordanceHandle.beginKeyboardPress)
- scenario: In a strip with overshoot set to hide, press an arrow on a focused seam, then leave the seam focused while a layout preset button or shortcut updates the two pane sizes from application state. Later press an arrow on that same seam to reach its floor and arm a hide, then confirm with Enter. The first arrow's capture survives because neither arrow key release nor a pause ends an unarmed keyboard gesture, and samePress accepts the same pane identities after the host resize. Confirming the hide restores the sizes from before the host update instead of those at the start of the later resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard capture lifetime tied to focus instead of resize interaction
- confidence: likely

## A panel omitted by the chrome map still participates in model focus navigation
- where: src/react/Container.tsx:514 (StoreContainer)
- scenario: Give a store-driven container two visible focusable children and provide a chrome map that matches only the second, as in src/react/Container.test.tsx. The first child gets neither a DOM wrapper nor a published rect, but the geometry publication omits it from the exclusion list because the strategy placed it. The focus geometry therefore reports undefined for isPlaced, and the reachable-leaf walk accepts its missing rect. Model focus and successor selection can still choose a child the container cannot focus in the DOM.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry publication filters rects without excluding undrawn children
- confidence: sure

## Declarative Container drops the order prop of its child presets
- where: src/react/Container.tsx:327 (DeclarativeContainer)
- scenario: Mount two Panels with explicit order values under a declarative Container for an imperative parent node. Reversing their order values has no effect on that parent's childOrder. The children report their new values into the default no-op registry, or into an ancestor preset's registry, where the membership filter removes entries for this parent. The declarative branch never owns a registry or reconciles its own child order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declarative parent scope has no matching child-order owner
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
