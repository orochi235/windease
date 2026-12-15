## A resize with no pointer capture stops following the pointer outside the handle
- where: src/react/AffordanceHandle.tsx:324 (AffordanceHandle)
- scenario: When pointer capture is unavailable, press the narrow strip gutter and drag off its hit box into a pane. The fallback listens only for release and cancel. The pane sizes and any bury indicator freeze until pointerup applies the entire missed movement at once. The gutter should keep resizing and show the prospective bury during movement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release-only pointer capture fallback
- confidence: sure

## Replacing a chrome handler for the same kind can crash its mounted nodes
- where: src/react/NodeRenderer.tsx:82 (NodeRenderer)
- scenario: Render a panel with a hook-using chrome handler that calls useState and then useEffect. Switch its kind's map entry to a different handler that calls two useState hooks, keeping the same store and node. ChromeSlot invokes both handlers in the same React fiber, so React sees a different hook order and can throw. Switching to a different renderer needs an independent hook lifetime.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: hook slot keyed by kind but shared by distinct handlers
- confidence: sure

## Prepending a declarative pane puts it after memoized siblings
- where: src/react/ParentContext.tsx:90 (useChildRegistry.snapshot)
- scenario: In a JSX-ordered Zone, render two memoized keyed Panel components A and B with stable props. Prepend C without changing A or B. They skip rendering, so the registry sees prior [A, B] and observes only C. With no observed existing slot, it appends C and reports [A, B, C] to order reconciliation, despite JSX declaring [C, A, B].
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: memoized siblings supply no positional anchors
- confidence: sure

## After a raise, a flow drop before the first pane can become a no-op
- where: src/react/Container.tsx:607 (StoreContainer)
- scenario: Render flow panes A, B, C with reorder and raise enabled. Raise A so the store order is [B, C, A] and the displayed slots stay [A, B, C]. Drag C to the start, before A. The hit test translates the drawn seam to the store seam before A in [B, A], which is index 1. C is already at index 1, so the store emits no reorder and C stays last onscreen.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/seamIndex.ts
- size: design
- cause: drop seams commit against stacking order instead of flow slots
- confidence: sure

## A cross-container insert into a raising flow container always gets the last visual slot
- where: src/react/Container.tsx:614 (StoreContainer)
- scenario: A flow container with raise enabled shows A and B. Drop C from a different parent at the seam before A. The store inserts C at index 0 and emits node.moved. The flow slot listener only handles node.reordered, so rendering retains A and B and appends the newly seen C. The user sees A, B, C after dropping before A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow slot tracking ignores the insertion index of arrivals
- confidence: sure

## A held strip seam can start resizing a different pair of panes
- where: src/react/AffordanceHandle.tsx:204 (AffordanceHandle.movePointer)
- scenario: Hold the neighbor-resize seam between A and B in a strip ordered A, B, C. While the pointer is down, the host hides B. The seam after A keeps its ID and React reuses the captured element. The next pointermove dispatches to that ID, which now resizes A and C. Changing a seam's affected panes should end the original gesture.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/container-host/strategy-calls.ts
- size: function
- cause: pointer gesture does not retain the seam's affected panes
- confidence: sure

## Removing gutters from the tab order also prevents programmatic keyboard access
- where: src/react/AffordanceHandle.tsx:508 (AffordanceHandle)
- scenario: Set affordanceTabStops={false} on a container with several gutters and offer a shortcut that focuses a gutter before the user presses its resize keys. The gutter is a div with no tabindex, so focus() cannot focus it and the arrow keys never reach the resize handler. A negative tabindex would keep the gutter out of sequential navigation while allowing the shortcut to focus it, as the reveal and click handles already allow.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted tabindex on an otherwise non-focusable element
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 7 findings, files read: 6 -->
