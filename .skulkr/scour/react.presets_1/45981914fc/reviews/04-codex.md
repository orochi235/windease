## Clearing the controlled placement prop leaves its last declared size in the store
- where: src/react/presets/reconcile.ts:99 (usePresetReconciler)
- scenario: A panel keeps its onPlacementChange handler and changes its placement state from { size: { h: 100 } } to undefined to relinquish its fixed height. Reconciliation forgets the declared keys and leaves the 100px size in effect. Passing an empty bag on the same controlled path releases the height.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts
- size: function
- cause: deletion reconciliation runs only when the next bag exists
- confidence: sure

## Adding a field to controlled zoom feedback prevents the window from restoring
- where: src/react/presets/reconcile.ts:112 (usePresetReconciler)
- scenario: A desktop window zooms while uncontrolled, then the host enables onPlacementChange with an empty placement bag. The user unzooms and the host feeds back the callback bag with one extra application field. Reconciliation fails both the identity and whole-bag equality checks, so the old zoomRecord and zoomed size stay in the store instead of being removed while applying the extra field.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts
- size: design
- cause: deletion feedback requires identity or equality of the complete bag
- confidence: sure

## Removing a Panel container prop throws after a pane has been dropped into it
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: A panel with container, acceptsDrops and renderImperative receives a pane via drag and drop. The app removes the container prop and its nested JSX in one render to return the panel to leaf mode. The dropped pane stays in childOrder and removeContainer throws container-not-empty during the layout effect, so the render crashes instead of safely handling the occupied container.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: design
- cause: demotion assumes every child unmounts with the JSX
- confidence: sure

## Mounting a hidden preset can throw if a visibility observer closes it
- where: src/react/presets/reconcile.ts:169 (lifecycleFor)
- scenario: A host synchronously unregisters a newly shown panel from its node.transitioned listener, for example after deciding it duplicates an existing window. Mounting that panel with hidden={true} first calls showNode to reach the state from which it can hide. The listener removes the node, then hideNode throws because the id is gone. The lifecycle callback should stop when the record it was transitioning has been removed.
- evidence: read
- severity: low
- fix: src/react/presets/reconcile.ts
- size: function
- cause: second transition uses the pre-show record's state
- confidence: sure

## A second layout view disables placement control in a custom layout scope
- where: src/react/presets/layout-hooks.ts:86 (usePlacementControl)
- scenario: A custom LayoutScope supplies registerPlacementControl for a child Panel, and a stock Container for the same parent id mounts elsewhere as a second view. The stock registration displaces the custom registration, so resizing through the custom view writes straight to the store instead of invoking the panel's onPlacementChange. A controlled placement prop can then restore the old size on the next render.
- evidence: read
- severity: low
- fix: src/react/presets/layout-hooks.ts
- size: function
- cause: registered hosts replace the scope host instead of including it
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

<!-- done: 5 findings, files read: 9 -->

