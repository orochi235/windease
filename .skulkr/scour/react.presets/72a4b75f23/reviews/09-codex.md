## Removing an arrange-locked Panel's container throws
- where: src/react/presets/panel/Panel.tsx:119 (Panel)
- scenario: Render an empty Panel with container and lock={{ arrange: true }}, then remove the container prop while retaining the lock. The commit throws LockedError instead of deferring the capability change until unlock, as the same preset does for strategy changes.
- evidence: read
- severity: medium
- size: function
- cause: unconditional demotion through the locked store mutator
- confidence: sure

## Promoting a Panel writes to the store before React commits the render
- where: src/react/presets/panel/Panel.tsx:134 (Panel)
- scenario: Add a container prop to a committed leaf in a transition whose newly rendered content suspends, then abandon that transition. The committed leaf now has a container in the store even though the promotion never committed. Apply the new capability only when the render commits, before registering its children.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: capability promotion during speculative render
- confidence: sure

## Changing a mounted Panel's kind leaves its drop-policy label stale
- where: src/react/presets/panel/Panel.tsx:86 (Panel)
- scenario: Change a mounted Panel from kind="draft" to kind="published" while keeping its id. A destination that accepts published nodes still sees draft. Zone reconciles the equivalent kind change on the existing record.
- evidence: read
- severity: low
- size: function
- cause: kind read only by the registration factory
- confidence: sure

## Adding a container and an arrange lock to a mounted Panel throws
- where: src/react/presets/panel/Panel.tsx:136 (Panel)
- scenario: Render a leaf and then give it both container={{ strategyId: 'grid' }} and lock={{ arrange: true }}. Reconciliation installs the lock before ensureContainer checks it, so the update throws. Mounting a Panel with exactly those props succeeds because the factory creates the capability before installing the lock.
- evidence: read
- severity: medium
- size: function
- cause: promotion applies the new lock before creating the capability
- confidence: sure

## Giving an unnamed flow Zone a strategy remounts its existing panes
- where: src/react/presets/zone/ZoneShell.tsx:79 (ZoneShell)
- scenario: Start a Zone with hints={{ render: 'flow' }} and no strategyId, type in an uncontrolled input inside its Panel, then supply strategyId="grid" and remove the flow hint. preserveChildBoxes changes to true and PresetShell inserts an AbsoluteWrapper above the existing subtree. The input remounts and loses its value on the layout switch.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: wrapper presence depends on whether the strategy prop was supplied
- confidence: sure

## A withheld Zone cannot report its content size to its parent
- where: src/react/presets/shell/PresetShell.tsx:238 (PresetShell)
- scenario: In a shelf Zone, put a nested Zone with hints={{ sizing: { w: 'content', h: 'content' } }} and no preferredSize. The shelf initially withholds it for lack of a size. The outer wrapper creates the offscreen measurement box, but every Zone supplies a frame and that frame gets display:none while withheld. Its content stays unmeasurable so the shelf cannot place it.
- evidence: read
- severity: medium
- size: line
- cause: frame concealment bypasses the offscreen-measurement exception
- confidence: sure

## Overlapping declarative panes give the drop hit-test the wrong stacking order
- where: src/react/presets/shell/AbsoluteWrapper.tsx:77 (AbsoluteWrapper)
- scenario: Enable stackOnDrop on a desktop Zone, declare two overlapping Panels, then raise the first one above the second and drag a third pane over their shared area. The drop hook measures zIndex on each stamped inner panel, while AbsoluteWrapper assigns the true stacking depth to its parent. The hit-test sees both at depth zero and can choose the covered pane instead of the visible one.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: drop geometry and depth are read from different DOM boxes
- confidence: sure

## The README's scrolling Zone clips the overflow its wrapper should scroll
- where: src/react/presets/zone/ZoneShell.tsx:184 (ZoneShell)
- scenario: Use the README's “When panes don't fit” setup with a sized overflow:auto ancestor, the shipped stylesheet, and no Zone viewport or scrollRef. When the vertical strip exceeds the viewport, the preset removes the grown height from its shell and inserts an absolute spacer inside it. The shell's overflow:hidden clips both the extra panes and the spacer, so the ancestor cannot scroll to those panes.
- evidence: read
- severity: medium
- fix: README.md
- size: function
- cause: external scroll extent kept inside the clipping shell
- confidence: sure

## A Zone silently drops view and fit when CSS lays out its children
- where: src/react/presets/zone/ZoneShell.tsx:64 (ZoneShell)
- scenario: Give a flow Zone a designed viewport and view={{ x: 0, y: 0, scale: 2 }}. The Zone promises the Container view contract, but its layout host is disabled and its flow style omits the transform. A store-driven Container applies the same view to the same CSS-only arrangement. With fit="contain", the Zone similarly creates a frame without fitting the inner box.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/Zone.tsx, src/react/presets/shell/PresetShell.tsx
- size: function
- cause: presentation transform gated on strategy placement
- confidence: sure

## A child component's own order update never reaches sibling reconciliation
- where: src/react/presets/shell/PresetShell.tsx:138 (PresetShell)
- scenario: In a flow-only Zone without explicit sort, let each child component own state and pass it to its Panel as order. Start with orders 1 and 2, then update only the second component to order 0. Its binding reports the new order to the registry, but that report schedules no parent render. The parent's layout effect does not rerun and childOrder stays stale until another update reaches the Zone.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/useNodeBinding.ts
- size: design
- cause: child registry reports do not notify the reconciler
- confidence: sure

## An unfitted nested Zone breaks direct-child selectors in a flow-only Zone
- where: src/react/presets/zone/ZoneShell.tsx:197 (ZoneShell)
- scenario: Put a Panel and a nested unfitted Zone in a flow-only Zone with no strategyId, as the README prescribes when direct DOM children are needed. A selector such as .dock > [data-node] applies to the Panel but misses the nested Zone, because the latter always emits a frame DOM element even with display:contents.
- evidence: read
- severity: low
- size: design
- cause: unconditional frame wraps nested Zone chrome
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

<!-- done: 11 findings, files read: 14 -->
