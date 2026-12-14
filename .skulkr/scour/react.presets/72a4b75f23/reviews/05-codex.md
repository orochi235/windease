## Giving a panel a container prop ignores its first strategy if it already has the capability
- where: src/react/presets/panel/Panel.tsx:97 (Panel)
- scenario: Mount a leaf panel, give it a container imperatively through store.ensureContainer(id, 'strip', {}), then render it with container={{ strategyId: 'grid', config: { cols: 2 } }}. Promotion is skipped because the capability exists. The first strategy declaration is compared to itself and the config alone patches the old strip, so the panel hosts strip instead of the declared grid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing baseline for the first strategy declaration
- confidence: sure

## Switching a recursive panel between flow and placed layout remounts its panes
- where: src/react/presets/panel/PanelShell.tsx:54 (PanelShell)
- scenario: Toggle hints.render between 'flow' and 'placed' on a panel with a registered container strategy and nested panels. Its scope changes mode without preserving child boxes, so each nested PresetShell inserts or removes its AbsoluteWrapper. A child with local state or an iframe remounts, and an explicitly identified child can collide with its prior JSX owner before cleanup. Changing layout mode should keep the existing panes mounted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: panel scope omits stable child boxes
- confidence: sure

## A valid declarative pin to a later sibling's slot throws on initial mount
- where: src/react/presets/reconcile.ts:37 (makeReconciler)
- scenario: Mount a Zone with two Panel children and give the first pinned={1}. The binding reconciles the first panel during its registration render, before React renders the second sibling. setPinned checks an order of length one and throws PinIndexError for a slot that exists in the declared two-pane row. The pin should be applied after both children have registered.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: numeric pin validated against a partially mounted sibling list
- confidence: sure

## Removing a recursive panel's flow declaration leaves its children in flow
- where: src/react/presets/panel/Panel.tsx:95 (Panel)
- scenario: Give a recursive panel a registered grid strategy and hints={{ render: 'flow' }}, then remove hints to resume layout. The generic hint reconciler skips absent keys and Panel never clears its old render hint, so ContainerHost still reports flow. Zone explicitly clears the same hint when its declaration is removed.
- evidence: read
- severity: medium
- fix: src/react/presets/reconcile.ts, src/react/presets/zone/Zone.tsx
- size: function
- cause: removal of a declared render hint handled only on Zone
- confidence: sure

## Adding or removing a zone viewport remounts its contents
- where: src/react/presets/zone/ZoneShell.tsx:176 (ZoneShell)
- scenario: Switch a mounted Zone from a measured viewport to a fixed viewport={{ w: 600, h: 400 }} while keeping the same children. PresetShell adds a frame div above the existing shell, replacing the entire subtree. Inputs lose their state, and explicitly identified nested presets can hit the existing-owner check before the old children clean up. A drop registration whose options remain stable also continues to measure the detached wrapper because the ref object did not change. The viewport update should resize the same children and keep the target live.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: viewport presence changes ancestor element type
- confidence: sure

## A hidden fitted zone still consumes its frame's layout space
- where: src/react/presets/shell/PresetShell.tsx:228 (PresetShell)
- scenario: Put a root Zone with a fixed viewport and fit="width" above other content, then set hidden. Only the inner div gets display:none. The frame still has a positive computed height and leaves a blank space where the zone was. The outermost layout box should be hidden along with the zone.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: concealment applied inside the fitted frame
- confidence: sure

## A fitted zone clips overflowing content even when unclipped is true
- where: src/react/presets/zone/ZoneShell.tsx:84 (ZoneShell)
- scenario: With the shipped stylesheet, render a fitted Zone with unclipped and an absolutely positioned child that reaches past the designed viewport. The frame gets overflow:visible, but the inner .windease-zone still has overflow:hidden and cuts the child at the same edge. The zone should allow overflow through the frame when requested.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unclipped changes only the outer of two clipping boxes
- confidence: sure

## Imperative content-sized panes cannot get their first placement in a shelf zone
- where: src/react/presets/zone/ZoneShell.tsx:120 (ZoneShell)
- scenario: Register and show an imperative child in a shelf Zone with renderImperative, hints.sizing requesting content on both axes, and no preferredSize. Shelf withholds the item until it has a natural size. The zone skips its renderer and MeasuredContent until it has a rect, so measurement never starts and the pane never appears.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: natural measurement requires a prior placement
- confidence: sure

## Flow presets still use the inactive strategy's axis for drop hit-testing
- where: src/react/presets/shell/PresetShell.tsx:69 (PresetShell)
- scenario: Switch a vertical strip Zone to hints.render='flow' with children arranged horizontally by CSS and retain config.axis='y'. An ordinary insertion drag across the row still compares vertical midpoints, so moving along the row does not select the visible seams. The flow path promises to derive the axis from the actual CSS arrangement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: declared strategy axis takes precedence in flow mode
- confidence: sure

## The element split preview does not follow a sticky pane after scrolling
- where: src/react/presets/shell/SplitPreview.tsx:14 (SplitPreview)
- scenario: Use a scrollable strip Zone with a sticky leading pane, acceptsDrops, splitOnDrop, and splitPreview="element". Scroll far enough for the pane to stick, then drag over its split band. AbsoluteWrapper draws the pane at its stuck rect, while the shaded half uses its original unscrolled placement and can sit entirely outside the visible area. The shading should cover the corresponding half of the visible pane.
- evidence: read
- severity: low
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: split preview bypasses sticky placement adjustment
- confidence: sure

## Toggling a panel's draggable prop remounts its children
- where: src/react/presets/panel/PanelShell.tsx:94 (PanelShell)
- scenario: Turn on draggable after a recursive panel has mounted nested presets or a stateful form. The children move from a direct React child position into a new DragHandle subtree and mount again. This loses form state and can throw on a nested preset's still-registered explicit ID. Enabling the gesture should preserve the mounted children.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragHandle.tsx
- size: function
- cause: drag enablement changes subtree identity
- confidence: sure

## An imperative strategy switch cannot activate a preset whose original strategy was unregistered
- where: src/react/presets/zone/Zone.tsx:123 (Zone)
- scenario: Mount a Zone with strategyId="custom" and a registry containing grid but no custom entry, then call store.setStrategy(zoneId, 'grid') without changing React props. Zone previously disabled useContainerLayout and reads the strategy with getNode instead of subscribing to it. Updates inside ZoneShell cannot change the placesChildren prop, so the grid never starts until some unrelated update rerenders Zone. Panel uses the same nonreactive eligibility check.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx
- size: line
- cause: strategy eligibility read without a React subscription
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
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 12 findings, files read: 14 -->
