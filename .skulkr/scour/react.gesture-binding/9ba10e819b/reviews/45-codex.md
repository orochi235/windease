## Keyboard reveal leaves a pending focus handoff after revealing a nonfocusable pane
- where: src/react/RevealHandle.tsx:154 (revealAndFocus)
- scenario: Hide a Workspace root containing only static chrome, then reveal it with Enter. The fallback root receives DOM focus, but no descendant can take model focus. The subscription, document listeners and mutation observer remain live after that successful handoff, and unrelated DOM mutations keep running the search until another action happens to cancel it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no terminal path after fallback focus
- confidence: sure

## Keyboard reveal misses a descendant mounted later in another open shadow tree
- where: src/react/RevealHandle.tsx:175 (revealAndFocus)
- scenario: Inside one FocusProvider, keyboard-reveal a pane whose lazy chrome mounts its focusable wrapper into an already attached open shadow root. Let the store publish and the first retry run before the lazy DOM mounts, with the model node already registered. The observer watches the reveal button's trees and the binding's light subtree, so the shadow-only mount does not retry focus until unrelated activity. The pane should receive focus when its wrapper becomes available.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observes only the source button's shadow trees
- confidence: likely

## A custom seam can leave its container marked as resizing after switching to flow
- where: src/react/affordances.tsx:265 (AffordanceLayer)
- scenario: Start dragging the custom grip from CustomSeam.stories, then change the mounted Container to flow while the pointer is held. The flow branch drops the entire AffordanceLayer. The custom grip's gesture cleanup calls onActive(false), but CustomAffordance has already disabled the callback in its insertion cleanup and AffordanceLayer only reconciles its reports on updates. The surviving Container retains its dragging ID, including in overlay context.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unmount omits cleanup of forwarded gesture state
- confidence: sure

## A held custom seam can write to a replacement container
- where: src/react/affordances.tsx:334 (AffordanceLayer)
- scenario: Render two grids that each emit the same local track-seam ID, and reuse one Container component by changing its parentId while a custom seam is held. A custom grip that keeps its pointer listeners until release, as the CustomSeam story does, retains the keyed component and calls a dispatch wrapper that now forwards to the replacement container. The next pointer move can resize the replacement grid.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: custom gesture identity omits the owning container
- confidence: likely

## Modal dialogs let keyboard navigation select a pane the browser cannot focus
- where: src/react/focus/domFocusAdapter.ts:96 (isVisibleFocusTarget)
- scenario: Open a native modal dialog with showModal() inside a focusable pane and press F6 in the dialog. Other panes still have boxes and no explicit inert attribute, so the resolver can select one and FocusProvider changes model focus. The browser keeps DOM focus inside the dialog because everything outside the modal is implicitly inert. The model should keep its focus inside the modal's reachable scope while it is open.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: visibility check misses implicit modal inertness
- confidence: sure

## Flow geometry omits panes rendered into the flow shell's open shadow root
- where: src/react/focus/useFlowGeometry.ts:96 (measure)
- scenario: Render a declarative flow Zone and portal its Panel children into the Zone wrapper's open shadow root, with CSS in that root arranging the children. The panels keep their store membership and FocusProvider can find their wrappers in the open root. The flow publisher uses a light-DOM child query and never reports their rectangles, so the pane wrappers cannot participate in F6 and directional navigation.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts
- size: function
- cause: light-DOM-only measurement and observation
- confidence: likely

## Placement status changes before the corresponding layout publishes on a throttled move
- where: src/react/focus/useGeometrySource.ts:163 (isPlaced)
- scenario: Move an unplaced child from a full grid to another container while a throttle is holding publication. The mounted grid still reports the child in its unplaced list, and rectOf still returns null, but isPlaced looks up the new truth parent and immediately changes from false to undefined. A caller reading the geometry of the mounted layout should still see the old grid's explicit exclusion until the move publishes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truth membership indexed into published geometry
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 7 findings, files read: 9 -->
