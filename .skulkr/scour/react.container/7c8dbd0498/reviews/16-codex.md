## A memoized sibling moves to the end when another sibling renders
- where: src/react/ParentContext.tsx:63 (useChildRegistry)
- scenario: A Zone declares a memoized Panel A followed by Panel B, both under a LayoutScope with a stable value so a new Zone layout value does not force A to render. Update B's title on a parent render without changing either pane's order. A skips render and B reports its position. The registry reports B,A, so the Zone reorders the store even though JSX order stayed A,B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations sort ahead of all unobserved committed entries
- confidence: sure

## Replacing a hook-using chrome handler in the same slot corrupts hook state
- where: src/react/NodeRenderer.tsx:54 (ChromeSlot)
- scenario: Render a node with a function-form handler that calls useState, then switch its chrome prop to another handler that calls useState and useEffect. The node ID and resolved key stay the same, so React runs the new hook sequence in the old ChromeSlot and throws. Even two handlers with the same hook sequence can inherit each other's state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: handler execution shares the slot's hook identity even across different implementations
- confidence: sure

## A resize lock can refuse the drag but still let its release destroy a pane
- where: src/react/AffordanceHandle.tsx:115 (AffordanceHandle permitsBury)
- scenario: Arm a strip seam configured to destroy on overshoot. An application-level pointerup capture handler commits lock.resize on an affected pane, then pointerup reaches the still-mounted handle before React removes it. Dispatch checks truth and refuses any final resize. Bury checks the parent arrange lock and the victim's destroy locks, so pointerup can still unregister the victim through the newly disabled seam.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bury permission omits affected panes' live resize locks
- confidence: sure

## Flow drops into a raise-enabled container can appear at the end regardless of the drop slot
- where: src/react/Container.tsx:580 (StoreContainer)
- scenario: A CSS-flow Container with raise enabled shows A,B. Drop C from another container before A. The store inserts at index 0 and emits node.moved, but the renderer keeps the previous A,B slots and assigns C the last slot. The store reads C,A,B while the user sees A,B,C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow slot tracking observes reorders but ignores structural insertions
- confidence: sure

## Reordering a flow pane after a raise can reshuffle unrelated panes
- where: src/react/Container.tsx:448 (StoreContainer)
- scenario: In a reorderable CSS-flow Container, raise A in the displayed A,B,C row. The render preserves A,B,C while the store becomes B,C,A. Drag C between A and B. The insertion is mapped to the slot before B in the store, then the reorder listener copies that whole store order to the visual slots. The user sees C,B,A after dropping at the A,C,B seam.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/seamIndex.ts
- size: design
- cause: visual slot order and reorder commit order diverge after a raise
- confidence: sure

## A flow split preview can paint behind the pane it previews
- where: src/react/Container.tsx:335 (FlowSplitPreview)
- scenario: Use a flex or grid flow Container with raise and split-on-drop enabled. Hover a split edge of an opaque pane whose flow stacking rank is 1 or higher. Its wrapper paints above the preview, whose depth is hardcoded to 0, so the shaded half can disappear even though the drop will split.
- evidence: read
- severity: low
- fix:
- size: line
- cause: measured preview geometry drops the target pane's stacking depth
- confidence: sure

## Switching hook-using overlay implementations can throw or reuse unrelated state
- where: src/react/Container.tsx:75 (OverlaySlot)
- scenario: Switch the overlay prop between two renderer functions while leaving the Container mounted, for example from a stateful drop overlay to a measurement overlay with an extra effect. React invokes both in the same OverlaySlot hook sequence, causing a hook-order error or inheriting state from the previous renderer.
- evidence: read
- severity: low
- fix:
- size: design
- cause: replacing an overlay renderer preserves the old renderer's hooks
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 7 findings, files read: 6 -->
