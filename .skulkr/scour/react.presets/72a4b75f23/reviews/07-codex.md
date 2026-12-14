## A suspended panel upgrade changes the committed store
- where: src/react/presets/panel/Panel.tsx:135 (Panel)
- scenario: Update an already mounted leaf Panel to add a strip container while rendering content that suspends. The committed leaf can remain on screen while the store already exposes the new container and any changed lock. If the update is abandoned and the leaf renders again, declaredContainer was never set by a commit and the extra capability can persist. The upgrade should take effect only when the new tree commits.
- evidence: read
- severity: medium
- size: function
- cause: capability and lock writes before commit
- confidence: sure

## Removing the container prop from an empty arrange-locked panel throws
- where: src/react/presets/panel/Panel.tsx:119 (Panel)
- scenario: Mount an empty Panel with container and lock={{ arrange: true }}, then remove only container while keeping lock. Reconcile reasserts the arrange lock and calls removeContainer without force, so the update throws LockedError. The declared capability change should either apply as host configuration or defer cleanly under the lock.
- evidence: read
- severity: medium
- size: line
- cause: unguarded declarative capability removal
- confidence: sure

## Switching a flow-only zone to a strategy remounts its panes
- where: src/react/presets/zone/ZoneShell.tsx:79 (ZoneShell)
- scenario: Start with a Zone using hints={{ render: 'flow' }} and no strategyId, with a Panel containing an edited uncontrolled input. Rerender the same Zone with strategyId="strip" and without the flow hint. preserveChildBoxes turns on immediately and PresetShell inserts AbsoluteWrapper above the existing pane. React replaces the pane subtree and loses the input value. The shell should preserve existing pane state during the transition.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: placement wrapper lifetime tied to strategyId presence
- confidence: sure

## Preset stacking hit tests ignore the depth of ordinary panes
- where: src/react/presets/shell/AbsoluteWrapper.tsx:74 (AbsoluteWrapper)
- scenario: Use a desktop Zone with stackOnDrop and overlapping declarative Panels. Each placement's z-index is set on AbsoluteWrapper, but the data-node harvested by useDropIntentTarget is on the inner shell. The hit test reads that inner element's computed z-index, which is auto, so it loses the stacking order and can select a covered pane instead of the one on top.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/AbsoluteWrapper.tsx, src/react/presets/shell/PresetShell.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: hit-test identity and placement depth live on different elements
- confidence: sure

## A non-fitted nested zone breaks direct-child CSS in a flow-only zone
- where: src/react/presets/shell/PresetShell.tsx:233 (PresetShell)
- scenario: In a flow-only Zone that omits strategyId as the README directs, put a nested Zone matching a rule such as .dock-grid > .windease-zone. ZoneShell always supplies a frame and PresetShell inserts it even with fit unset. The display: contents frame preserves the CSS layout box behavior but still prevents the direct-child selector from matching.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/shell/PresetShell.tsx
- size: function
- cause: inactive fit frame remains in the DOM
- confidence: sure

## Panel kind updates leave drop policies using the mount-time kind
- where: src/react/presets/panel/Panel.tsx:86 (Panel)
- scenario: Rerender a mounted Panel from kind="preview" to kind="document", then drag it to a target whose accepts.kinds contains only document. The store still reports preview because Panel only reads kind in its factory. The drop is refused even though the mounted Zone preset handles the corresponding kind update.
- evidence: read
- severity: medium
- size: function
- cause: missing kind reconciliation
- confidence: sure

## The README flow example uses unbranded panel IDs
- where: src/react/presets/props.ts:11 (CommonBindingProps)
- scenario: Paste the README's “Letting CSS do the layout” TSX example into a typed consumer with DOCK declared as a NodeId. The literals in <Panel id="a" /> and <Panel id="b" /> fail to typecheck because the preset requires a branded NodeId. The example should construct the IDs with asNodeId or omit the props.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: example passes raw strings to branded ID props
- confidence: sure

## Flow presets ignore an explicit drop axis
- where: src/react/presets/shell/PresetShell.tsx:75 (PresetShell)
- scenario: Set config={{ axis: 'x' }} on an acceptsDrops Zone in flow mode with one child. The README says this overrides inferred drop direction. PresetShell only passes axis when hostsLayout is true, so the hook falls back to inferring y from the single rect. A drop on the right half at the child's upper edge can insert before it instead of after it.
- evidence: read
- severity: medium
- size: line
- cause: explicit axis gated on strategy placement
- confidence: sure

## A leaf panel can intercept drops meant for its enclosing zone
- where: src/react/presets/shell/PresetShell.tsx:74 (PresetShell)
- scenario: Give an inner Panel acceptsDrops as part of shared props while it has no container, inside a Zone that also accepts drops. Hover the leaf with a draggable sibling. The shell registers the leaf anyway, the innermost target wins, and acceptance rejects it because it has no container. The outer Zone never receives the offer. A leaf should not register or the Panel props should reject this combination.
- evidence: read
- severity: medium
- size: line
- cause: drop registration ignores container capability
- confidence: sure

## Zone props admit a missing strategy outside flow mode
- where: src/react/presets/zone/Zone.tsx:22 (ZoneProps)
- scenario: Render <Zone /> or switch a Zone's hints from flow to placed without supplying a strategyId. Both declarations typecheck and then throw during binding. The prop type should require a strategyId unless hints explicitly select flow.
- evidence: read
- severity: low
- size: design
- cause: strategyId optional independently of the render mode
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

<!-- done: 10 findings, files read: 14 -->
