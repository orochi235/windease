## An arrange-locked Panel throws when its empty container is removed
- where: src/react/presets/panel/Panel.tsx:119 (Panel)
- scenario: Render an empty Panel with `container={{ strategyId: 'strip' }}` and `lock={{ arrange: true }}`, then remove the container prop while retaining the lock. The same Panel throws LockedError from removeContainer during reconciliation instead of completing the declarative capability change or deferring it until unlock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Unguarded capability removal under the node's arrange lock
- confidence: sure

## A withheld content-sized Zone cannot measure itself
- where: src/react/presets/shell/PresetShell.tsx:238 (PresetShell)
- scenario: Put a nested Zone with `hints={{ sizing: { w: 'content' } }}` in a parent layout that withholds panes without a size, such as a shelf, and omit any preferred width. PresetShell gives it the offscreen measurement wrapper, then sets its inner Zone frame to display:none. The observer cannot obtain the natural width that would let the parent place the pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Inner frame ignores the offscreen measurement exception
- confidence: sure

## An abandoned render can permanently promote a leaf Panel in the store
- where: src/react/presets/panel/Panel.tsx:135 (Panel)
- scenario: Start with a committed leaf Panel, then use a transition to add its container prop and render a child that suspends. Supersede the transition with an update that leaves the Panel a leaf. The first render already called ensureContainer and emitted container.added. The later commit has no declared container to remove because declaredContainer is only updated by committed reconciliation, so the store retains a container the JSX never committed.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Render-phase mutation of an already committed node
- confidence: sure

## Panel keeps the first kind after its kind prop changes
- where: src/react/presets/panel/Panel.tsx:86 (Panel)
- scenario: Render a Panel with `kind="document"`, then update the same keyed Panel to `kind="tool"`. The store continues dispatching chrome and drop policies for document. Zone reconciles the equivalent prop change through setKind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Kind is recorded only by the registration factory
- confidence: sure

## A registering nested Zone exposes an empty placement bag
- where: src/react/presets/zone/Zone.tsx:102 (Zone)
- scenario: Mount a nested Zone with `placement={{ size: { w: 160 } }}` and have a store listener snapshot it on node.registered. The synchronous listener sees no size, and the size arrives as a second mutation. A Panel with the same placement exposes it in the registration event. The Zone factory also registers before rejecting a reserved pinned key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The Zone factory omits placement and its pre-registration validation
- confidence: sure

## Stack and split drops can select a pane behind the visible pane
- where: src/react/presets/shell/AbsoluteWrapper.tsx:77 (AbsoluteWrapper)
- scenario: Use a desktop Zone with stackOnDrop and two overlapping declarative Panels. Give the first Panel `placement={{ layer: 'top' }}` and drag a third pane into their overlapping centers. Depth is applied to each outer placement box, while the hit-test reads computed z-index from the inner data-node shell. Both shells read as depth zero, so the later Panel behind the top layer wins and becomes the stack target.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: The drop hit-test reads depth from a different element than positioning uses
- confidence: sure

## Switching a strategy-less flow Zone to placed remounts its children
- where: src/react/presets/zone/ZoneShell.tsx:79 (ZoneShell)
- scenario: Render a Zone with `hints={{ render: 'flow' }}` and no strategyId, type into an uncontrolled input inside a Panel, then switch the same Zone to `strategyId="strip"` and omit the flow hint. preserveChildBoxes changes from false to true, so PresetShell inserts AbsoluteWrapper above its existing subtree and the input loses its draft.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: Wrapper identity depends on whether the current props name a strategy
- confidence: sure

## An explicitly flowing Zone ignores its view and fit props
- where: src/react/presets/zone/Zone.tsx:158 (Zone)
- scenario: Give a CSS-flow Zone a registered strip strategy, a 400 by 300 viewport and `view={{ x: 20, y: 0, scale: 2 }}`. The explicit flow hint prevents the layout host from being created and ZoneShell uses composeZoneStyle, so the CSS contents neither pan nor zoom. The same view on a flow Container transforms its contents as documented by the shared contract.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/react/presets/shell/PresetShell.tsx
- size: function
- cause: The flow path skips the host and styles that carry presentation transforms
- confidence: sure

## The split preview can be painted below the pane it should shade
- where: src/react/presets/shell/SplitPreview.tsx:16 (SplitPreview)
- scenario: Enable `splitOnDrop` and `splitPreview="element"` on a desktop Zone with one opaque Panel. Hover in that window's split band. The preview rect is computed, but the window wrapper has a positive z-index and the preview has auto depth. The shade is painted behind the unchanged window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Preview overlay has no stacking level relative to positioned panes
- confidence: sure

## An imperative pane misses the armed state of its bury gesture
- where: src/react/presets/zone/ZoneShell.tsx:137 (ZoneShell)
- scenario: Render store-created panes with renderImperative in a strip Zone configured with overshoot hide and affordances enabled. Drag a seam until a pane is armed to hide. The affordance updates buryArmedId, but the imperative pane is rendered directly through AbsoluteWrapper and never receives data-bury-armed, so pane highlighting works for its JSX sibling only.
- evidence: read
- severity: low
- fix: src/react/presets/shell/AbsoluteWrapper.tsx
- size: function
- cause: The imperative wrapper bypasses the shell that applies the armed marker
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
