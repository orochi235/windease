## A detached scroll ref clears the preset's viewport instead of falling back to its shell
- where: src/react/presets/layout-hooks.ts:19 (presetViewportTarget)
- scenario: Render a layout-hosting Panel with a scroll ref for a conditional scroller. When the scroller is absent, the still-present ref object with current null wins over the Panel shell. useDropContainerLayout sees no element and clears the viewport, so the strategy stops placing children even though the shell is measurable. The shell should supply the viewport while the scroller is absent.
- evidence: read
- severity: medium
- size: function
- cause: ref object presence used as element presence
- confidence: sure

## A placement control misses writes to the new parent inside the transaction that moves its Panel
- where: src/react/presets/layout-hooks.ts:123 (usePlacementControl)
- scenario: With a mounted Panel declaring onPlacementChange and mounted layout hosts for two zones, call store.transact(() => { store.moveNode(panel, secondZone); secondHost.writePlacement(panel, { size: { w: 200 } }, 'resize'); }). The new host sees the moved Panel in truth but has no placement control until node.moved is delivered at commit. The size is written directly and the callback is skipped. A controlled write should go to the Panel's callback in the new parent.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/react/placement-hosts.ts
- size: design
- cause: parent-scoped control registration follows post-commit events
- confidence: sure

## Removing a container declaration fails after it was added to an already promoted Panel
- where: src/react/presets/panel/Panel.tsx:129 (Panel)
- scenario: Mount a leaf Panel, promote it with store.ensureContainer, then render it with a matching container prop and finally remove that prop with no children remaining. The reconcile branch accepts the declaration for the existing capability but never marks declaredContainer. The ruled demotion is skipped and the Panel is still a container. The earlier ruling's implementation only recognizes declarations that installed the capability or were present on the first render.
- evidence: read
- severity: medium
- size: line
- cause: declaration tracking limited to mount and capability creation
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

<!-- done: 3 findings, files read: 9 -->
