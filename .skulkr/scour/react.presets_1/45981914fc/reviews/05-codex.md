## Adding a container prop to a store-promoted Panel ignores the declared strategy
- where: src/react/presets/panel/Panel.tsx:127 (Panel)
- scenario: Mount a leaf Panel, promote it with `store.ensureContainer(id, 'strip', { axis: 'x' })`, then give the same JSX Panel `container={{ strategyId: 'grid', config: { cols: 2 } }}` → prepareContainer is skipped because the capability already exists, and the strategy stays strip even though the new grid config is applied. The first declaration should select grid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an absent previous declaration is replaced with the requested strategy during comparison
- confidence: sure

## Removing the container prop throws after a Panel has received a dropped child
- where: src/react/presets/panel/Panel.tsx:142 (Panel)
- scenario: Configure a Panel with container, acceptsDrops and renderImperative, drop a pane into it, then remove the container prop → reconcile calls removeContainer on the still-populated record, throwing container-not-empty from the layout effect. A rendered prop change should preserve or explicitly relocate the store-owned pane without crashing the React tree.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unconditional removal of populated container capability
- confidence: sure

## An unrelated render can accept a refused controlled placement change
- where: src/react/presets/reconcile.ts:113 (usePresetReconciler)
- scenario: Zoom a desktop window while uncontrolled, then give it `placement={{}}` and an `onPlacementChange` handler that refuses the restore proposal by leaving state alone. Click restore and rerender the host for an unrelated change → the fresh empty object matches the refused proposal, so reconciliation deletes the live zoom record and size. The window should stay zoomed until the host accepts the proposal.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: object identity plus structural equality cannot distinguish refusal from cloned acceptance
- confidence: sure

## Editing a controlled desktop restore proposal leaves its zoom record installed
- where: src/react/presets/reconcile.ts:117 (usePresetReconciler)
- scenario: Zoom a desktop window while uncontrolled, then enable control with an empty placement and accept the restore with `setPlacement({ ...next, x: 24 })` to choose the restored x position → the edited bag misses both proposal matches, so the old full-viewport size and zoom record remain. The placement should restore the window at x=24 and clear its zoom record.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: proposal deletions depend on accepting the exact object or an equivalent clone
- confidence: sure

## The drop prop documentation excludes supported store-promoted Panels
- where: src/react/presets/props.ts:28 (CommonBindingProps)
- scenario: Set acceptsDrops on a leaf Panel and later promote it with `store.ensureContainer` → PresetShell registers the drop target once the live capability appears, although the public prop documentation says Panel requires the container prop. The docs should describe the capability requirement for both ways of promoting a Panel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation equates a live capability with its JSX declaration
- confidence: sure

## The offscreen sizing probe can create a huge horizontal scroll range in RTL
- where: src/react/presets/shell/AbsoluteWrapper.tsx:81 (AbsoluteWrapper)
- scenario: Give a placed Panel `style={{ overflow: 'visible' }}` and a `scrollRef` to a right-to-left horizontal scroller, then let a capped strategy withhold a content-measured pane → the hidden probe still has a positioned box 100,000 pixels to the left. Left is the scrollable side in RTL, so the probe can extend the scrollbar far beyond the real panes while the pane is withheld. Measuring it should preserve the layout's real scroll extent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the measurement probe uses a physical offset that participates in scroll overflow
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

<!-- done: 6 findings, files read: 9 -->
