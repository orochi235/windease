## A strip registered under an alias can reorder its panes when a seam is pressed
- where: src/react/affordance-hit.ts:22 (raiseOnPress)
- scenario: Register stripStrategy under an application strategy name and configure a two-pane strip with raise: 'click'. Press a default stretch seam whose affects lists only the leading pane. The literal strategy ID and multi-pane tests both miss it, so the press raises that pane to the end, reordering the strip and changing the seam during the resize. A seam press should leave child order alone.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: seam detection depends on registry keys and affected-pane count
- confidence: sure

## A custom reveal renderer can leave a pane marked armed after its handle disappears
- where: src/react/affordances.tsx:173 (AffordanceLayer)
- scenario: A custom reveal handle uses the supplied onArm callback while armed. Scroll its slot fully beneath a sticky pane. The layer removes the renderer at line 242, but the cleanup only checks IDs in the input affordance list, where the clipped handle remains. The host keeps the pane marked armed even though its handle is gone.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: function
- cause: arm cleanup tests input presence instead of rendered presence
- confidence: sure

## A container reveal can show a pane after the parent is locked
- where: src/react/RevealHandle.tsx:65 (RevealHandle)
- scenario: Arm a strip reveal. An application window capture listener registered before the press sets lock.arrange on the strip on pointerup. The reveal's window listener then commits from the still-mounted handle. Only Workspace supplies canCommit, and commitReveal checks the pane's hidden state but no arrangement or resize lock. The pane is shown even though the parent now refuses affordances.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: container reveal bypasses live affordance permission checks
- confidence: sure

## Zoom increases the height of a workspace with padding or borders
- where: src/react/Workspace.tsx:230 (Workspace)
- scenario: Use a content-box workspace with 20px of vertical padding and 300px of unzoomed content. The workspace saves offsetHeight as 320px and then sets minHeight to 320px during zoom. The browser adds the padding again, expanding the workspace to 340px and potentially introducing page scrolling. The zoomed root should fill the existing workspace.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: border-box measurement used as a content-box minimum
- confidence: sure

## A pending React transition can retarget a committed workspace seam
- where: src/react/Workspace.tsx:219 (Workspace)
- scenario: While a seam between two roots is visible, start a React transition that changes its sizes option from before to after and suspends a descendant. The old handle remains on screen. Dragging it invokes the stable dispatch callback, which reads the input written during the suspended render and resizes the other root. Dispatch should use the options of the committed handle.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: event-facing ref is mutated during render
- confidence: sure

## Shift+Arrow can rearrange an unrelated pane from a nonfocusable node wrapper
- where: src/react/focus/FocusProvider.tsx:285 (FocusProvider)
- scenario: In a store-driven Container, focus panel A and click a sibling group with no focus capability. Container gives that group's wrapper tabIndex -1, so DOM focus can land there, but the binding retains A as the store selection. Press Shift+Arrow while the group wrapper has focus. The handler checks only for data-node and can move A, even though the key originated on the group.
- evidence: read
- severity: medium
- fix: src/react/FocusProvider.tsx
- size: line
- cause: keyboard source is taken from store focus without matching the event target
- confidence: sure

## A resize handle in the desktop icon layer can intercept clicks on a window above it
- where: src/react/affordance-hit.ts:97 (hitArea)
- scenario: Use desktopStrategy(gridStrategy) with explicit icon items and grid span resizing. Place the first normal window over an icon's grid resize edge. The icon layer reports the edge at z 0 and the window is at z 1, but hitArea promotes the edge to z 1. Because the affordance layer renders after the windows, the edge can grab a press on the upper window and resize the covered icon.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/layout/desktop/layout.ts
- size: design
- cause: default hit depth overrides the wrapped strategy's stacking order
- confidence: sure

## An unrelated store change can steal focus from the workspace toolbar
- where: src/react/focus/FocusProvider.tsx:194 (FocusProvider)
- scenario: In the RootsInTheHostsLayout story, focus a pane and then click a workspace toolbar button inside the FocusProvider, such as ResizeLock. The toolbar button receives DOM focus without changing the selected pane. The store notification treats focus anywhere inside the provider as permission to restore the pane, so it moves the caret back to the pane while the user is operating the toolbar.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: subtree focus is mistaken for pane focus
- confidence: sure

## F6 leaves focus inside a pane's editor when that pane is the only navigable pane
- where: src/react/focus/FocusProvider.tsx:333 (FocusProvider)
- scenario: Put an input in the only visible pane, as can happen after zooming a workspace root. Focus the input and press F6. The navigation cycle wraps to the same pane, the browser action is prevented, and focusNode returns immediately because that pane is already selected. Focus stays in the input instead of returning to the pane wrapper, so the documented escape from pane content fails.
- evidence: read
- severity: low
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: same-pane keyboard navigation relies on a model focus transition
- confidence: sure

## Flow geometry discards a preset shell's offset within its placement box
- where: src/react/focus/useFlowGeometry.ts:46 (useFlowGeometry)
- scenario: In a placed Zone, use a flow Panel with its own container and give the panel shell a CSS horizontal margin of 32px. The panel's placement box stays at the layout's published origin and its flow children draw 32px to the right. The shell itself carries data-node, so the closest-wrapper query returns the shell and the fallback subtracts the shell's shifted position. Its children publish 32px too far left and directional navigation can choose the wrong pane.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: function
- cause: the measured shell is treated as the outer placement box
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 10 findings, files read: 8 -->
