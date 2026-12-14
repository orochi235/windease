## Switching the node shown by a standalone NodeRenderer retains the previous node's chrome state
- where: src/react/NodeRenderer.tsx:82 (NodeRenderer)
- scenario: An inspector renders `<NodeRenderer id={selectedId} chrome={chrome} />` with editor chrome containing an uncontrolled input initialized from the node's title. Select a different node of the same kind. The slot keeps the same React key, so the new node shows the previous node's input value and any other local editor state.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: chrome key omits node identity
- confidence: sure

## Replacing a chrome handler under the same kind can throw a React hook-order error
- where: src/react/NodeRenderer.tsx:51 (ChromeSlot)
- scenario: A consumer switches an editable panel to a read-only layout by replacing its `panel` handler. The two handlers use different numbers of hooks, as the different-kind handlers in `src/react/NodeRenderer.test.tsx` do. Because the slot key stays `kind:panel`, React encounters the new handler's hooks on the old handler's fiber and can throw during render.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: handler invoked directly inside a shared hook scope
- confidence: sure

## A partially memoized child list can reorder itself after an unrelated render
- where: src/react/ParentContext.tsx:61 (useChildRegistry)
- scenario: A Zone has panes A then B with no explicit sort keys. A is a memoized subtree under its own stable layout scope. An unrelated Zone render rebuilds B while A bails out. The shell clears the render observations, B is recorded, and A survives only as a committed entry appended after B. The Zone's default reconciliation writes B,A even though the JSX is still A,B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations replace committed sibling order
- confidence: likely

## Bury confirmation can destroy a pane that has moved to another container
- where: src/react/AffordanceHandle.tsx:123 (AffordanceHandle)
- scenario: Start a strip seam drag with destroy-on-overshoot. The release sample moves the seam from inside its range past the bury threshold, and a controlled placement callback synchronously moves the candidate pane into another dock. The handle arms and confirms against the old affordance before React commits the new one. It checks that the victim exists and can be destroyed, then unregisters it from its new parent. The original strip's seam should have lost authority over that pane.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: commit omits current membership validation
- confidence: likely

## Inline overlay callbacks remount the overlay on unrelated parent updates
- where: src/react/Container.tsx:541 (StoreContainer)
- scenario: Use the README's inline `overlay={({ placements }) => <Scene placements={placements} />}` form and put a stateful layer toggle or an uncontrolled input in Scene. A parent render creates a new callback, and passing that callback as the React element type replaces the entire overlay, resetting the toggle or input. Its live layout props can update without discarding the overlay.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: inline render callback used as component identity
- confidence: sure

## Focus raising in flow mode moves the pane being pressed
- where: src/react/Container.tsx:552 (StoreContainer)
- scenario: Use a flow Container with two focusable panes and `raise: 'focus'`. Press a button in the first pane. FocusProvider's focus-in handler raises the pane before pointer-up, and the flow render moves it to the other pane's CSS slot, so pointer-up can land away from the pressed button and its click is lost. The stable DOM slots used by the placed branch are bypassed entirely.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: flow branch renders in mutable stacking order
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
