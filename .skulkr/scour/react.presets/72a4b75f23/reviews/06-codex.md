## Removing an empty Panel's container prop throws under its arrange lock
- where: src/react/presets/panel/Panel.tsx:119 (Panel)
- scenario: Mount an empty recursive Panel with lock={{ arrange: true }}, then remove its container prop while keeping the lock. The layout is disabled by the prop, but the commit calls removeContainer, which throws LockedError. Strategy and config reconciliation defer under the same lock. Capability removal should have a consistent lock policy and, if deferred, apply when the lock lifts.
- evidence: read
- severity: medium
- size: function
- cause: unguarded capability removal and unlock subscription tied to the new prop
- confidence: sure

## Updating a mounted Panel's kind leaves its initial drop-policy identity in the store
- where: src/react/presets/panel/Panel.tsx:86 (Panel)
- scenario: Toggle a mounted Panel from kind="tool" to kind="document" without changing its ID. An accepts policy allowing documents still sees the old tool kind, and kind-based chrome dispatch reads the old label. Zone applies the same prop update through setKind.
- evidence: read
- severity: medium
- size: function
- cause: kind is used only by the registration factory
- confidence: sure

## A suspended Panel promotion changes the live store before it commits
- where: src/react/presets/panel/Panel.tsx:135 (Panel)
- scenario: Start with a mounted leaf Panel, then use a transition to give it a container and render a child that suspends. If the transition is superseded, the committed leaf remains on screen, but ensureContainer already published a container and the render already changed the declaration refs. The abandoned render should leave the capability and lock of the committed leaf intact.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: store mutations and declaration bookkeeping run during render
- confidence: sure

## Flow presets ignore the configured drop axis
- where: src/react/presets/shell/PresetShell.tsx:75 (PresetShell)
- scenario: Give an acceptsDrops flow Zone config={{ axis: 'x' }} and one visible child. The hit-test always infers 'y' from a single rect, so moving horizontally across that child's midpoint cannot change the insertion side. The documented axis override and the equivalent Container both use 'x'.
- evidence: read
- severity: medium
- size: line
- cause: explicit axis forwarding is gated on strategy placements
- confidence: sure

## Stack and split hit-tests can choose a pane behind the one under the cursor
- where: src/react/presets/shell/AbsoluteWrapper.tsx:77 (AbsoluteWrapper)
- scenario: In a desktop Zone with stackOnDrop, overlap two declarative Panels and set the earlier panel's placement layer to 'top'. The absolute outer wrappers paint the top pane above the later pane, but the drop harvester reads z-index on the inner data-node elements. Both inner elements have automatic z-index, so the tie selects the later pane behind the visible one.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: paint depth and the harvested node identity live on different elements
- confidence: sure

## An unplaced content-sized Zone hides its own measurement box
- where: src/react/presets/shell/PresetShell.tsx:238 (PresetShell)
- scenario: Put a Zone with content sizing inside a shelf with no preferredSize for that child. The shelf withholds it while it waits for natural size. AbsoluteWrapper supplies an offscreen measurable box, but the Zone frame independently gets display:none because the child is withheld. MeasuredContent cannot report the actual content extent. ZoneShell supplies the frame even with fit omitted.
- evidence: read
- severity: medium
- size: line
- cause: concealment on the inner frame overrides the offscreen measurement path
- confidence: sure

## Element split previews can paint behind the pane they should shade
- where: src/react/presets/shell/SplitPreview.tsx:16 (SplitPreview)
- scenario: Set splitPreview="element" and splitOnDrop on a desktop Zone with an opaque Panel. Hover a split band over the panel. Its absolute wrapper has a positive z-index from the desktop strategy, while the separate preview sibling has automatic z-index. The pane covers the shade, although the drop intent resolves to split.
- evidence: read
- severity: medium
- size: function
- cause: preview overlay does not share or exceed its target's stacking depth
- confidence: sure

## An auto-pruned declarative Zone leaves a visible shell in the layout
- where: src/react/presets/shell/PresetShell.tsx:119 (PresetShell)
- scenario: Render a nested Zone with autoPrune and a JSX title, then drag its last child into another container while the application keeps the Zone in JSX. The store removes the emptied Zone. The missing record yields neither a hidden lifecycle nor an unplaced entry, so the titled shell remains in flow with data-node set to the deleted ID. The old parent's DOM drop harvest can still see it as a pane.
- evidence: read
- severity: medium
- size: function
- cause: a disappeared registered node follows the same rendering path as one awaiting initial registration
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

<!-- done: 8 findings, files read: 14 -->
