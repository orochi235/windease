## Dropping before a raised pane can leave the dragged pane in its old slot
- where: src/react/presets/layout-hooks.ts:61 (usePresetFlowLayout)
- scenario: A flow zone with focus raising and reordering displays A, B, C. Focus A, so the store order becomes B, C, A while CSS still displays A, B, C. Drag C to the leading seam before A. The hit-test routes that seam to the slot before A in store order, which is already C's store slot. No reorder event fires, so the CSS order stays A, B, C instead of becoming C, A, B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/dnd/useDropIntentTarget.ts, src/dnd/DragEngine/tree.ts
- size: design
- cause: visual placement only updates after a store index changes
- confidence: sure

## Reusing a child ID after removal restores its old flow slot
- where: src/react/presets/layout-hooks.ts:104 (usePresetFlowLayout)
- scenario: In a flow zone with focus raising, register A, B, C and focus A. Remove B, then register a new child with ID B at the end. The store appends the new B, but the retained pre-raise order still contains B and places it back before C. Moving successive panes into the zone and then unregistering them also grows the retained list with every removed ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retained flow order handles moves but ignores unregistration
- confidence: sure

## Removing a Panel's container prop throws after a pane has been dropped into it
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: Promote a Panel to a drop target with a container strategy and renderImperative, then drop a store-owned pane into it. Switch back to the leaf JSX by removing the container prop. The Panel invokes removeContainer with a nonempty childOrder and throws from its commit effect. Declarative demotion needs a defined path for live store children, such as deferring demotion until they leave.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: automatic demotion assumes that all children unmount with the JSX
- confidence: sure

## A Zone reports an unknown placement status for panes it deliberately leaves undrawn
- where: src/react/presets/zone/ZoneShell.tsx:152 (ZoneShell)
- scenario: Register and show a focusable store-owned child in a strip Zone without renderImperative. The strategy gives it a rect, and the Zone removes that rect from published geometry because there is no DOM for the child. A consumer reading useGeometrySource().isPlaced(id) gets undefined instead of false. The container Panel path explicitly reports the equivalent child as unplaced.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/imperative-children.tsx
- size: function
- cause: geometry filtering drops rects without publishing their exclusion
- confidence: sure

## Custom Zone sorts miss changes to imperative and pinned children
- where: src/react/presets/shell/PresetShell.tsx:213 (PresetShell)
- scenario: Give a Zone a stable ChildSort that puts an imperatively registered Inbox before its declared panes whenever Inbox is present in currentChildIds. Register Inbox after mount. The observed JSX IDs and order keys stay the same, so the cached sort skips the new child and Inbox remains appended. The same cache misses a pin or unpin that changes which observed children the callback receives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sort cache omits documented callback inputs
- confidence: sure

## Plain flow zones ignore store reorders of imperative children
- where: src/react/presets/shell/imperative-children.tsx:32 (useImperativeChildren)
- scenario: Render two store-owned panes A and B in a flex flow Zone using renderImperative, with no sort, pins, reordering config or raising config. Call store.reorderInParent(B, 0). The store keeps B, A, but the imperative renderer sorts by the previous DOM order and the flow layout supplies no CSS order, so the user still sees A, B.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts
- size: function
- cause: stable paint order is applied even when nothing projects visual order
- confidence: sure

## Files read

src/react/presets/defined.ts
src/react/presets/drop-bag.ts
src/react/presets/index.ts
src/react/presets/layout-hooks.ts
src/react/presets/panel/Panel.tsx
src/react/presets/panel/PanelShell.tsx
src/react/presets/props.ts
src/react/presets/reconcile.ts
src/react/presets/shell/AbsoluteWrapper.tsx
src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx
<!-- done: 6 findings, files read: 15 -->
