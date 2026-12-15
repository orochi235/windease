## Removing a Panel's container prop throws after an accepted drop leaves a child inside
- where: src/react/presets/panel/Panel.tsx:139 (Panel)
- scenario: Promote a panel with `container` and `acceptsDrops`, then drop an imperative node into it. When the host closes the tray by removing `container`, the dropped child stays in the store even if all nested JSX is removed. The preset calls `removeContainer` on the nonempty tray and throws from its commit effect. It should defer demotion until the tray is empty or explicitly handle the surviving children.
- evidence: read
- severity: medium
- size: function
- cause: demotion skips the store's empty-container precondition
- confidence: sure

## A move into or out of a CSS-flow container applies earlier raises to pane positions
- where: src/react/presets/layout-hooks.ts:47 (usePresetFlowLayout)
- scenario: In a CSS-grid zone with `raise: 'focus'`, focus A in a row laid out as A, B, C. A keeps its slot while the store order becomes B, C, A. Move C to another zone. The move clears the saved slot order and surviving panes render as B, A, exchanging slots due to the unrelated earlier focus. The move should remove C from the slot order without applying A's paint rank to the surviving panes.
- evidence: read
- severity: medium
- size: function
- cause: a membership move discards the saved slot order for every child
- confidence: sure

## A flow preset ignores a child's first order prop change on screen
- where: src/react/presets/layout-hooks.ts:32 (usePresetFlowLayout)
- scenario: Render two Panels without `order` in a flex Zone that uses CSS flow, then set the second Panel's `order` to 0. The child registry reports the new value and sibling reconciliation puts the second Panel first in `childOrder`. The layout hook still sees two undefined `node.order` values from the factories and emits no CSS order, so the panels stay in JSX order.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: flow ordering checks the initial node field instead of the live order declaration
- confidence: sure

## Explicit sorting immediately undoes a focus raise in a flow Zone
- where: src/react/presets/shell/PresetShell.tsx:197 (PresetShell)
- scenario: Give an overlapping CSS-flow Zone a `sort` callback that orders A then B and `config={{ raise: 'focus' }}`. Focus A. The store raises it above B, but the shell's next layout effect re-applies the sort to the same array the flow hook uses for paint depth. A drops behind B again while still focused. The sort should determine the CSS slots without undoing the raise.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts
- size: design
- cause: explicit sort and raise write the same order used for depth
- confidence: sure

## Grid fit refusal blocks every incoming drop into a flow Panel
- where: src/react/presets/drop-bag.ts:23 (dropBag)
- scenario: Give a recursive Panel a registered grid strategy with `drop: { cell: true, fit: 'refuse' }` and enable `acceptsDrops`. Switch that Panel to `hints={{ render: 'flow' }}` so CSS arranges its children. The bag marks it as flowing but still forwards `cellAt`. The grid host supplies no cell in flow mode, so the drop hook rejects every incoming item before the CSS hit-test runs. A flow Zone with the same settings omits the cell hook and can accept an insertion.
- evidence: read
- severity: medium
- size: line
- cause: cell probing is forwarded when strategy placement is disabled
- confidence: sure

## A controlled Panel with an explicit parent silently takes uncontrolled seam writes
- where: src/react/presets/layout-hooks.ts:73 (usePlacementControl)
- scenario: Render a Panel outside its parent container's JSX and supply that parent through `parentId`. Lay out the parent with a strip host and give the Panel `onPlacementChange`. The seam can resize the Panel because it belongs to the parent in the store, but the Panel registers its callback only through the enclosing layout context. The seam writes directly to the store without calling the callback, or the next declarative placement reconcile reverts the resize if a placement prop was supplied.
- evidence: read
- severity: medium
- fix: src/react/presets/panel/Panel.tsx, src/react/useContainerLayout.ts
- size: design
- cause: placement control follows JSX layout scope exclusively
- confidence: sure

## A fixed-height Zone clips positive overflow inside its external scroller
- where: src/react/presets/zone/ZoneShell.tsx:116 (ZoneShell)
- scenario: Place a strip Zone with `overflowMode: 'scroll'` in an outer `overflow: auto` div and pass that div's ref as `scrollRef`. Give the Zone `style={{ height: '100%' }}` so it fills the frame when empty. As panes exceed the frame downward, the inline height overrides the generated scroll extent, and the Zone retains the stylesheet's `overflow: hidden` because there is no leading margin. The outer scroller cannot reach the clipped panes. A recursive Panel opens its overflow for the same positive extent.
- evidence: read
- severity: medium
- size: line
- cause: visible overflow is gated only on leading overflow when an external scroller is present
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
<!-- done: 7 findings, files read: 14 -->
