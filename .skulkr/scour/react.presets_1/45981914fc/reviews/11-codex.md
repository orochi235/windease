## A Panel cannot relinquish an empty container it adopted from the store
- where: src/react/presets/panel/Panel.tsx:129 (Panel)
- scenario: Mount a leaf Panel, promote it with store.ensureContainer, then pass a container prop and later remove it while it is empty. The previous ruling is implemented for initially declared containers and JSX promotions, but this adoption takes the existing-container path, which never records that JSX declared it. Removal skips the existing removeContainer call, leaving the tray able to accept children.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: line
- cause: missing declaration tracking on adoption
- confidence: sure

## An unattached scroll ref disables preset viewport measurement
- where: src/react/presets/layout-hooks.ts:19 (presetViewportTarget)
- scenario: Keep a container Panel mounted with a scrollRef created by useRef and render the element that owns the ref only when scrolling is enabled. While that element is absent, the Panel has a sized shell but no layout viewport. The helper returns the ref object whose current is null, and useDropContainerLayout clears the viewport. The helper's documented fallback would measure the shell and keep placing children.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/PanelShell.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/container-layout/layout.ts
- size: function
- cause: ref presence mistaken for element presence
- confidence: sure

## A batched move can bypass a Panel's placement control
- where: src/react/presets/layout-hooks.ts:117 (usePlacementControl)
- scenario: Mount a Panel with onPlacementChange and keep layout hosts for both containers. In store.transact, move the Panel to the second container and then call that ContainerHost's writePlacement to size it there. The destination host accepts the write because membership already changed in truth, but the move event that attaches the control is still queued. The sizing write mutates store placement and never calls onPlacementChange.
- evidence: read
- severity: medium
- fix: src/react/placement-hosts.ts, src/container-host/placement.ts
- size: design
- cause: placement ownership follows post-commit events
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
