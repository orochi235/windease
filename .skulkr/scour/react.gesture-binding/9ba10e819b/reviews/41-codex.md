## Replacing the Workspace store can leave a custom seam permanently active and armed
- where: src/react/Workspace.tsx:613 (Workspace)
- scenario: A function-form workspace seam calls onActive(true) and onArm(rootId) during a drag, then a host using the exported React store Context switches its value while keeping the Workspace mounted. The keyed AffordanceLayer unmounts with both reports still held, and its replacement starts with empty tracking maps. The old custom handle's cleanup callbacks are disabled by its insertion-effect cleanup, so Workspace keeps data-workspace-dragging and can continue marking a root with the same ID as data-bury-armed. The reports should clear when the owning layer is removed.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: teardown only prunes handles inside a surviving layer
- confidence: sure

## A refused click affordance can still raise a pane
- where: src/react/affordances.tsx:334 (AffordanceLayer)
- scenario: In a desktop with raise set to click, press a window control whose action is invalid by release time, for example after the host removes that control from the window's placement while its old rendered button is still present. The binding raises the window before ContainerHost checks whether the affordance still exists. A rejected click should leave the stack order alone. The same ordering lets subscribers react to the raise before the click action is validated.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/react/affordance-hit.ts
- size: design
- cause: click raise runs outside live dispatch validation
- confidence: sure

## A workspace seam stays at its old position when a shadow scroller moves its roots
- where: src/react/Workspace.tsx:542 (Workspace)
- scenario: Render WorkspaceRoot children through a React portal into an open shadow root on a host inside the workspace, with both roots inside an overflow frame in that shadow root. Scrolling the frame moves the roots without resizing them. The wrapper's capture listener never receives the non-composed scroll event, so the seam stays at its previous coordinates until another measurement. It should follow the roots during scrolling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll observation stops at the shadow boundary
- confidence: sure

## Focus lookup can select a pane in unassigned light DOM
- where: src/react/focus/domFocusAdapter.ts:57 (findInDomScope)
- scenario: A pane wrapper remains under an open shadow host whose slots do not assign that wrapper, while another visible binding for the same node ID exists in the focus scope. The light-DOM query finds the unassigned wrapper, composedParent walks its ordinary parent chain, and isVisibleFocusTarget accepts its CSS display and visibility. The adapter tries to focus an element with no rendered box and misses the displayed binding. Scope lookup should skip unassigned light children.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: light-DOM enumeration is treated as rendered-tree membership
- confidence: sure

## Switching an ancestor to inert leaves the focus entry pane stale
- where: src/react/focus/FocusProvider.tsx:387 (FocusProvider)
- scenario: Mount an unfocused FocusProvider in an inert sidebar. Its initial entry computation finds no visible focus wrappers. Open the sidebar by removing the outer element's inert attribute while keeping its geometry and React subtree intact. That mutation is outside the observed subtree, so every pane can remain at tabindex=-1 until another update. Opening the sidebar should restore an entry pane immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility ancestry exceeds mutation observation scope
- confidence: likely

## Flow geometry can overwrite the geometry of the active rendering of the same root
- where: src/react/focus/useFlowGeometry.ts:37 (useFlowGeometry)
- scenario: Mount two renderings of a flow root under one GeometryProvider, with the same pane IDs at different locations, as a host does when retaining another rendering of the root. The placed geometry publisher uses GeometryOwnership to keep a rendering that lost the root origin from publishing descendants, but the flow publisher writes every child's rectangle unconditionally. A scroll or resize on the non-owning rendering can make arrow navigation score its positions against the active rendering.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: flow measurements ignore root geometry ownership
- confidence: sure

## A keyboard reveal drops its focus request when the pane mounts slowly
- where: src/react/RevealHandle.tsx:146 (revealAndFocus)
- scenario: Press Enter on a strip's reveal button when the newly shown focusable pane is code-split and stays behind a Suspense fallback for longer than ten animation frames. The reveal button disappears, no target wrapper exists yet, and the retry gives up. When the pane mounts, its model focus was never requested, so the keyboard caret stays outside the pane. The handoff should survive the load while the user remains in the reveal interaction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus handoff expires on a fixed frame count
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
