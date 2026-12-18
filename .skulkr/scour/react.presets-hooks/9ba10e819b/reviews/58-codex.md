## Nested placed geometry can use pane chrome as its slot and lose the chrome inset
- where: src/react/focus/usePublishGeometry.ts:396 (usePublishGeometry)
- scenario: A placed Container renders a recursive panel through its chrome handler. The handler wraps the documented inner Container in a data-node wrapper for the same ID, with a margin that puts that wrapper 20 px inside the outer positioned pane. The combined closest selector finds the inner wrapper before the positioned pane. If the pane starts at x=100 and the inner Container starts at x=120, a child at local x=5 is published at x=105 instead of x=125, because the 20 px inset was canceled when converting to page coordinates. Directional navigation then compares the child at the wrong position.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: placement slot and same-ID chrome use interchangeable selectors
- confidence: sure

## Measuring a flow container captures fixed-position content inside the pane
- where: src/react/measure.tsx:9 (MeasuredContent)
- scenario: A flow preset is sized by its content in a placed parent and renders a position: fixed notification or menu inside the pane. The observation wrapper adds contain: layout, making itself the containing block for the fixed element. A menu with top: 0 and right: 0 now anchors to the pane and moves with it instead of anchoring to the viewport. The same chrome stays viewport-fixed when the pane uses a declared extent.
- evidence: read
- severity: medium
- size: function
- cause: layout containment changes descendant positioning
- confidence: sure

## Hiding a placed subtree through an application state attribute leaves its geometry published
- where: src/react/focus/usePublishGeometry.ts:226 (usePublishGeometry)
- scenario: A host button toggles aria-expanded on a wrapper around a nested placed container, and CSS hides the nested container with an attribute selector. The wrapper fits inside a fixed-size root, so the root does not resize, and the button's update does not render the nested publisher. The publisher's mutation observer ignores the attribute, and its element binding's resize callback only checks whether the bound element changed. An existing useGeometrySource reader therefore keeps getting the hidden descendant's previous rect until an unrelated refresh.
- evidence: read
- severity: low
- size: function
- cause: the visibility observer only tracks a fixed list of attributes
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 6 -->
