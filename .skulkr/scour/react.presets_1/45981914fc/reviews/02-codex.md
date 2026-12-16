## Removing a Panel's container prop throws after a pane has been dropped into it
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: Render a tray Panel with container, acceptsDrops and renderImperative, drop a store-owned pane into it, then turn the tray feature off by removing container from the mounted Panel. The preset calls removeContainer during its layout effect and throws container-not-empty. A populated tray needs to defer demotion or preserve or relocate its remaining children through an explicit transition.
- evidence: read
- severity: medium
- fix: src/react/presets-declarative.test.tsx
- size: function
- cause: demotion assumes all children unmount with JSX
- confidence: sure

## A controlled Panel loses its custom layout registration when a second view mounts
- where: src/react/presets/layout-hooks.ts:86 (usePlacementControl)
- scenario: Render a Panel with onPlacementChange under a custom LayoutScope and ParentScope backed by a ContainerHost. Mount a stock Container for the same parent in a second view. The host registry changes, and the control detaches from the still-mounted custom host. Dragging a seam in the custom view now writes directly to the store and skips the callback.
- evidence: read
- severity: medium
- fix: src/react/placement-hosts.ts, src/react/presets-affordances.test.tsx
- size: function
- cause: registered views replace the context host
- confidence: sure

## Controlled zoom restoration loses deletions when the host augments the returned placement
- where: src/react/presets/reconcile.ts:113 (usePresetReconciler)
- scenario: Zoom a desktop pane while uncontrolled, then enable controlled placement with an empty declaration. When the user unzooms, accept the callback bag using setPlacement({ ...next, source: 'user' }). The callback omits the restored x, y, size and zoomRecord keys, but the augmented copy fails the equality check and the previous declaration owns none of those keys. The pane stays zoomed despite the host accepting the gesture.
- evidence: read
- severity: medium
- fix: src/react/presets-affordances.test.tsx
- size: design
- cause: deletion tracking depends on whole-bag equality
- confidence: sure

## A withheld content-height pane can stay withheld after its strip grows wider
- where: src/react/presets/shell/AbsoluteWrapper.tsx:73 (AbsoluteWrapper)
- scenario: In a vertical strip with overflowMode 'unplaced', place a fixed-height pane first and a content-height paragraph pane second. Let both fit at 120px wide, then shorten the viewport until the paragraph is withheld. Widen the strip while keeping the shorter height. The paragraph would wrap onto fewer lines at the new width, but its offscreen probe keeps measuring at 120px and the strategy still refuses to place it. The last-width behavior covered by presets-content-sizing.test.tsx needs to account for a changed cross-axis constraint.
- evidence: read
- severity: medium
- fix: src/react/presets-content-sizing.test.tsx
- size: function
- cause: probe width survives viewport changes
- confidence: likely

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

<!-- done: 4 findings, files read: 9 -->
