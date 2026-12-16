## A recursive Panel throws when its container prop is removed while children remain
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: Mount a recursive Panel with a child Panel, then remove the outer container prop while keeping both components mounted. Removing the capability calls Store.removeContainer, which throws container-not-empty. The same failure occurs when the remaining child was dropped in and rendered through renderImperative. The preset should retain the live container while it still owns children and handle the pending demotion without crashing the React commit.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx, src/react/useNodeBinding.ts
- size: design
- cause: demotion assumes the store child list is empty
- confidence: sure

## An unrelated rerender can accept a refused controlled zoom proposal
- where: src/react/presets/reconcile.ts:113 (usePresetReconciler)
- scenario: Zoom a desktop Panel while its placement is uncontrolled, then enable control with an inline placement={{}} and a callback that declines the unzoom request. Clicking Zoom again proposes an empty bag. A later unrelated rerender constructs a fresh empty prop bag. The identity and equality checks interpret that as acceptance and delete the live zoom geometry and zoomRecord even though the callback declined the change. Recreating an unchanged declaration should preserve the refused zoom.
- evidence: read
- severity: medium
- size: design
- cause: structural equality with a pending proposal doubles as acknowledgment
- confidence: sure

## A custom layout cannot register a controlled Panel with an explicit parentId
- where: src/react/presets/layout-hooks.ts:85 (usePlacementControl)
- scenario: An application registers a container manually, supplies its LayoutScope with containerId and registerPlacementControl, and renders a Panel with an explicit parentId and onPlacementChange inside that scope. With no ParentScope and no preset-managed layout host, contextParent is null and the fallback registration is skipped. The custom layout never receives the Panel's commit handler even though the scope identifies the Panel's actual store parent.
- evidence: read
- severity: low
- size: line
- cause: fallback matches ParentContext instead of the layout provider's identity
- confidence: sure

## An offscreen measurement probe can create a huge horizontal scroll range in RTL
- where: src/react/presets/shell/AbsoluteWrapper.tsx:81 (AbsoluteWrapper)
- scenario: In an RTL scrolling dock, a mounted content-height pane is withheld when a strip uses overflowMode 'unplaced'. The preset keeps measuring it in an absolute box at left: -100000. Left is the scrollable overflow direction for the RTL scroller, so this invisible box can add nearly 100,000 pixels to its horizontal scroll range. Measuring the withheld pane should leave the dock's scroll extent alone.
- evidence: read
- severity: medium
- size: function
- cause: measurement relies on a physical offset being beyond the scroll origin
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
