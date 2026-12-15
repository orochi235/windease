## An armed destroy can commit after a pane becomes resize-locked
- where: src/react/AffordanceHandle.tsx:115 (AffordanceHandle)
- scenario: Arm a strip seam configured with overshoot destroy, then let the host set lock.resize on either affected pane from a release listener before the handle processes pointerup. The store lock has changed even though the handle is still mounted. The final resize would be refused by ContainerHost, but release can still unregister the victim because the bury permission only rechecks parent arrange and victim destroy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete lock revalidation on bury commit
- confidence: sure

## A memoized child can lose its declared sibling position when a parent rerenders
- where: src/react/ParentContext.tsx:63 (useChildRegistry.snapshot)
- scenario: Render a preset Zone with memoized Panel A under a stable custom LayoutScope, followed by Panel B using the Zone's layout context. Rerender the Zone with a changed title prop only on B. The shell resets observations and A skips render, so the registry sees B this pass and emits B before the retained A. The default reconcile then switches the store order and layout slots even though JSX order stayed A, B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: design
- cause: partial render observations treated as a complete prefix
- confidence: sure

## Changing a chrome handler can change the hook order of a mounted component
- where: src/react/NodeRenderer.tsx:54 (ChromeSlot)
- scenario: A host switches a panel's kind-map entry between a compact handler using useState and a detailed handler using useState followed by useEffect. Both are valid ChromeHandlers and ChromeSlot explicitly supports hooks. The kind key stays the same, so the detailed handler runs inside the compact handler's existing hook list and React throws when it reaches the extra hook.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: handler functions share hook identity by dispatch key
- confidence: sure

## Switching overlay render functions can throw on a hook count change
- where: src/react/Container.tsx:75 (OverlaySlot)
- scenario: Switch a Container overlay from a function component that uses useState to one with the same initial useState followed by a useEffect. Both fit OverlayRenderer, but the stable OverlaySlot invokes them in the same fiber, so the switch throws instead of mounting the replacement overlay.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: different render functions share one hook list
- confidence: sure

## A raised flow container appends cross-parent drops to the last CSS slot
- where: src/react/Container.tsx:579 (StoreContainer)
- scenario: A flow Container with raise enabled displays A and B. Drop X from a different parent before A. The store inserts X first and emits node.moved, but the flow slot cache only refreshes on node.reordered. The render retains A and B and appends X, so the pane appears at the opposite end from the drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow slot cache misses cross-parent arrivals
- confidence: sure

## Hiding a flow pane under raise permanently loses its CSS slot
- where: src/react/Container.tsx:580 (StoreContainer)
- scenario: A flow Container with raise enabled starts with A and B in that order. Hide A and show it again. Lifecycle changes leave childOrder intact, but hiding A removes its cached slot and showing appends it after B. A visibility toggle has changed the visual order with no reorder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot retention uses visible pane IDs
- confidence: sure

## A same-parent flow drop can rearrange the wrong slots after a raise
- where: src/react/Container.tsx:442 (StoreContainer)
- scenario: A flow Container shows A, B, C. Focus raises A, leaving the displayed slots A, B, C while the store order becomes B, C, A. Drop C between A and B. The hit-test anchors the drop before B in store order, yielding C, B, A. The non-raise reorder listener copies that entire order into the flow slots, so the block lands first and A jumps to the end instead of showing A, C, B.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: store stacking order doubles as the flow insertion order
- confidence: sure

## NodeRenderer displays registered nodes before they are shown
- where: src/react/NodeRenderer.tsx:77 (NodeRenderer)
- scenario: Register a root and a child for an editor session, then call showNode when each is ready. Root invokes their chrome immediately after registration while their lifecycle is still mounted. Container's child renderer and the layout host wait for visible, so switching between these entry points exposes pre-show content on the NodeRenderer path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lifecycle allowlist expressed as two exclusions
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx  
src/react/Container.tsx  
src/react/LayoutContext.tsx  
src/react/NodeRenderer.tsx  
src/react/ParentContext.tsx  
src/react/Provider.tsx

<!-- done: 8 findings, files read: 6 -->
