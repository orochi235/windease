## Fitted flow panes are hit-tested at the wrong stacking depth
- where: src/react/presets/shell/PresetShell.tsx:288 (PresetShell)
- scenario: In a flow zone with overlapping fitted child zones and stack-on-drop enabled, raise the earlier child above the later one and drag a third pane over the overlap. The raised child's z-index lives on its fit frame, while the drop hit-test reads the inner data-node element's z-index. The children can tie at zero and the drop stacks onto the later, covered child instead of the one in front.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: painted box and measured depth element differ
- confidence: sure

## Raising an imperative pane with tied placement depth leaves it behind
- where: src/react/presets/shell/imperative-children.tsx:32 (useImperativeChildren)
- scenario: Render two overlapping store-owned panes in a placed Zone using a custom strategy that gives both the documented planar depth z: 0. Call store.raise on the first pane. The store moves it to the last child slot, but the hook keeps the old DOM order and the wrappers still tie in CSS stacking depth. The originally later pane stays in front, even though the same store order now puts the raised pane last.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/AbsoluteWrapper.tsx
- size: function
- cause: stable DOM slots lack a paint-order tiebreaker
- confidence: sure

## Re-enabling pinning can leave an explicitly parented Zone unpinned
- where: src/react/presets/zone/Zone.tsx:146 (Zone)
- scenario: Render a parent Zone and a memoized sibling Zone with an explicit parentId and pinned={true}. Set the parent's allowsPinning to false and then true. Disabling clears the child's pin, but enabling changes only the parent record. The child's binding observes its own strategy and sizing and its parent's lock events, so an otherwise unchanged child need not reconcile its declared pin when pinning becomes available again.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: function
- cause: pin reconciliation does not observe parent policy changes
- confidence: likely

## A block-flow Zone changes store order without moving its JSX panes
- where: src/react/presets/shell/PresetShell.tsx:287 (PresetShell)
- scenario: Use the README's flow Zone with sort={preserveStoreOrder} and two JSX Panels in ordinary block flow. Reorder the second pane to the first slot through the store or Shift-arrow. The shell assigns the new CSS order values, which have no effect on block layout, so the store reports the new order while the two panes stay in their original visual slots.
- evidence: read
- severity: medium
- fix: src/react/presets/layout-hooks.ts
- size: design
- cause: managed order relies on flex or grid item ordering
- confidence: sure

## Imperatively changing a Zone's kind leaves stale chrome classes
- where: src/react/presets/zone/ZoneShell.tsx:173 (ZoneShell)
- scenario: Mount a Zone with a title and no kind prop, then call store.setKind(id, 'group'). The live node is a group and the unchanged declaration lets that store edit persist, but the shell keeps emitting windease-zone and windease-zone__title from the original prop default. The same node therefore selects group chrome in store-driven rendering and zone chrome in its preset.
- evidence: read
- severity: low
- fix: src/react/presets/zone/Zone.tsx
- size: line
- cause: wrapper reads declared kind instead of live kind
- confidence: sure

## Files read

src/react/presets/shell/PresetShell.tsx
src/react/presets/shell/SplitPreview.tsx
src/react/presets/shell/imperative-children.tsx
src/react/presets/shell/types.ts
src/react/presets/zone/Zone.tsx
src/react/presets/zone/ZoneShell.tsx

<!-- done: 5 findings, files read: 6 -->
