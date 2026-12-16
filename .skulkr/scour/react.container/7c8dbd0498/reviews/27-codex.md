## Prepending a declarative pane appends it when existing panes are memoized
- where: src/react/ParentContext.tsx:131 (useChildRegistry)
- scenario: A Zone renders a keyed list of React.memo-wrapped Panels A and B with stable props. A nested list update prepends X while A and B bail out. The registry sees and receives a report only for X. Its snapshot retains A and B in their old slots and appends X, so the default JSX-order reconciliation lays them out as A, B, X instead of X, A, B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: position inferred from renders and effects that memoized siblings skip
- confidence: sure

## Switching same-named chrome handlers can throw a hook-order error
- where: src/react/NodeRenderer.tsx:43 (resolveChrome)
- scenario: A caller changes a ChromeMap's panel entry from a regular chrome handler to an editor chrome handler. Both functions are named renderPanel in their own modules, and the editor uses an additional useState hook. The existing ChromeSlot key survives, so React executes the new hook sequence in the already mounted slot and can throw instead of switching chrome.
- evidence: read
- severity: medium
- size: design
- cause: function name used as the identity of a hook-owning renderer
- confidence: sure

## Raising a pane with a tied placement depth leaves it below its sibling
- where: src/react/Container.tsx:729 (StoreContainer)
- scenario: A store-driven strip with `overflowMode: 'overlap'` and `raise: 'click'` lays out A and B at 160px each in a 240px viewport. Click the exposed part of A. The store raises A by moving it after B, but the frozen DOM slots still put B last and both wrappers have auto z-index, so B still covers A in the overlap. The declarative presets resolve ties against current store order.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: stable DOM order without store-order paint depth for ties
- confidence: sure

## Separate child commits in the same task can reorder unchanged JSX
- where: src/react/ParentContext.tsx:58 (useChildRegistry)
- scenario: A Zone lays out A, B, C in JSX order. C and A live under independent memoized wrappers. In one task the host uses separate flushSync calls to update C's local title and then A's local title. Both underlying Panels report unchanged order values, in the order C then A. The registry merges those commits into one microtask and swaps their slots, so the store and layout become C, B, A despite unchanged JSX order.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: temporal effect order mistaken for order within one JSX list
- confidence: sure

## An armed keyboard seam can bury a pane installed by snapshot restore
- where: src/react/AffordanceHandle.tsx:190 (AffordanceHandle)
- scenario: In a store-driven strip with destroy overshoot, use arrows to arm the seam against pane B at its minimum, then restore a snapshot into the same store with the same pane IDs and clamped sizes. The seam keeps its React key and still reports the same endpoint. Enter destroys the newly restored B because keyboard confirmation rechecks the ID and endpoint alone. It should clear the old arm when the original pane instances are replaced.
- evidence: read
- severity: medium
- size: function
- cause: keyboard gesture stores a victim ID without a lifecycle identity
- confidence: sure

## A held strip seam can resize a grid span after a strategy swap
- where: src/react/AffordanceHandle.tsx:69 (samePress)
- scenario: Press a resizable horizontal strip's single-pane seam after A. While held, switch the container to a resizable grid in which A can change its column span. Both strategies can emit the key resize-x-A with kind resize-x and affects [A]. A's node, parent and visibility survive the swap, so both the render-time and dispatch-time checks accept the old press. Continuing the drag can resize A's grid span using a grab offset from the strip seam. The strategy swap should end the original resize gesture.
- evidence: read
- severity: medium
- size: design
- cause: gesture identity omits the producing strategy
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
