## Removing a Panel's container declaration throws if a dropped pane remains
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: Mount a Panel with container, acceptsDrops and renderImperative, then drop a pane into it and withdraw the optional container prop. The layout effect unconditionally calls removeContainer on the occupied tray. The store throws container-not-empty, so toggling the prop can trip an error boundary and tear down the tray and pane. The preset needs a defined nonthrowing demotion path for a tray it cannot yet remove.
- evidence: read
- severity: medium
- size: design
- cause: unconditional demotion of an occupied container
- confidence: sure

## Explicitly parented Panels miss placement control in a custom LayoutScope
- where: src/react/presets/layout-hooks.ts:85 (usePlacementControl)
- scenario: A custom strategy host supplies LayoutScope with containerId and registerPlacementControl, and renders Panel with parentId set to that same container, as Panel permits. Without an extra ParentScope, contextParent is null, so the hook skips the supplied registration. A seam then writes directly to the store and never calls the Panel's onPlacementChange.
- evidence: read
- severity: medium
- size: line
- cause: fallback matches the JSX parent against the store parent instead of checking the layout scope's container
- confidence: sure

## Editing a controlled zoom reply can leave the desktop zoom record installed
- where: src/react/presets/reconcile.ts:114 (usePresetReconciler)
- scenario: Zoom a desktop Panel while placement is uncontrolled, then enable onPlacementChange with an empty declared placement bag and click zoom again to restore. If the host feeds back the proposed bag with a local metadata field added, the new object fails both identity and whole-bag equality. The preset merges the new field but retains the former size and zoomRecord because neither was in a prior declaration. The reply renders as still zoomed even though the host accepted the restore and added one field.
- evidence: read
- severity: medium
- size: design
- cause: deletion intent inferred only from identical or structurally equal replies
- confidence: sure

## A depth-zero placed pane can paint its children above a higher-depth sibling
- where: src/react/presets/shell/AbsoluteWrapper.tsx:96 (AbsoluteWrapper)
- scenario: In a scrollable strip preset with one sticky pane and one scrolling recursive Panel, the sticky pane has z 2 and the scrolling panel has z 0. Give the recursive panel a desktop layout with three overlapping windows. The outer z-0 wrapper leaves z-index auto, so a nested window's z 3 can participate in the outer stacking context and paint in front of the sticky pane when scrolled underneath it. The sticky pane should cover the entire scrolling pane as it passes.
- evidence: read
- severity: medium
- size: line
- cause: depth zero leaves the wrapper without a stacking context
- confidence: sure

## A CSS-flow Panel without a strategy host leaves undrawn children in the keyboard cycle
- where: src/react/presets/panel/PanelShell.tsx:84 (PanelShell)
- scenario: Use a recursive Panel with container strategyId 'flow' and no registered strategy for it. Render a JSX child and register and show a second focusable child imperatively, without supplying renderImperative. The Panel calculates that the second child is undrawn, then disables the publication that would mark it unplaced. Flow measurement only sees the JSX child, so the second child's isPlaced result is undefined and keyboard traversal can select a pane with no DOM focus target.
- evidence: read
- severity: medium
- size: line
- cause: undrawn-child publication gated on a registered layout strategy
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
