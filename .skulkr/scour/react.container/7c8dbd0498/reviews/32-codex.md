## Keyboard confirmation cancels instead of hiding or destroying the armed pane
- where: src/react/AffordanceHandle.tsx:347 (AffordanceHandle)
- scenario: Focus a strip seam with overshoot set to hide, arrow past a pane's floor until it announces that Enter confirms the hide, then press Enter → the arm's identity is never recorded because the ref object is always truthy. The layout effect cancels the arm and the Enter handler also rejects it, so keyboard users cannot confirm the action.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: line
- cause: ref object checked instead of its current value
- confidence: sure

## A same-named chrome handler can inherit incompatible hooks
- where: src/react/NodeRenderer.tsx:44 (resolveChrome)
- scenario: Switch between two imported handlers both declared as `function PanelChrome`, passed into the same kind slot, with one calling useState once and the other calling it twice → the key stays the same and ChromeSlot calls the new handler on the old fiber, which throws a hook-count error. Changing the handler to show a different template should render that template with its own hook state.
- evidence: read
- severity: medium
- fix: src/react/NodeRenderer.tsx
- size: design
- cause: function name used as handler identity
- confidence: sure

## Recreating a node under the same ID can keep the deleted node's chrome state
- where: src/react/NodeRenderer.tsx:89 (NodeRenderer)
- scenario: In one store transaction, unregister a panel, register a fresh panel with the same ID and kind, and show it → React sees the replacement in the next committed view under the same key. A chrome component with an uncontrolled input or local state retains the deleted panel's data. The preset renderer keys imperative children by lifecycle identity, so it resets state for the same replacement.
- evidence: read
- severity: medium
- fix: src/react/NodeRenderer.tsx
- size: function
- cause: React key omits node registration identity
- confidence: sure

## A keyboard resize can dispatch to a changed track under the same affordance ID
- where: src/react/AffordanceHandle.tsx:662 (AffordanceHandle)
- scenario: Focus a grid track separator, then have the host change grid column configuration while the old separator is still committed in React. Press an arrow or Home before React commits the new layout → the host recomputes the track from live config and can find the same `track-x-0` ID with different affected panes. The keyboard event resizes that new track using the old separator's step or range. The pointer path passes a participant check into dispatch and would refuse the changed track.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: keyboard dispatch omits live participant validation
- confidence: sure

## Manual slot order never reaches the preset child registry
- where: src/react/ParentContext.tsx:97 (compareComposedOrder), src/react/ParentContext.tsx:158 (useChildRegistry)
- scenario: A custom element inside a preset hosts two preset panes as light-DOM children and uses an open shadow root with manual slot assignment. Assign the panes to one slot in reverse light-DOM order → the registry compares the assigned siblings by light-DOM document position and preserves the original store order. Changing an assignment alone also emits slotchange without a mutation the registry observes.
- evidence: read
- severity: low
- fix: src/react/ParentContext.tsx
- size: function
- cause: document order and mutation records substitute for slot order and slotchange
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
