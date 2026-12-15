## A measured viewport never rebinds after a descendant-only hide and show
- where: src/react/useContainerLayout.ts:124 (useElementBinding)
- scenario: A viewport element is conditionally removed by a descendant's own commit while the component calling this hook stays mounted. The resize callback in useElementBinding detects the null ref, calls host.setViewport(null), and leaves nothing observed. When the descendant shows its element again in its next commit, the hook has neither a render nor an observer that can detect the new element, so the layout keeps a null viewport.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: observing the old element is the only ref-change signal outside the hook owner's commits
- confidence: sure

## Negative overflow scroll compensation ignores explicit logical margins
- where: src/react/useContainerLayout.ts:492 (scrollExtentStyle)
- scenario: An LTR desktop with a window 60px left of the origin and content overflowing to the right mounts its scroller with a fixed viewport and style.marginInlineStart = 0. Whenever the logical declaration follows the generated marginLeft in the inline cascade, it wins and the box gets no left margin. useOverflowOrigin still scrolls right by 60px, shifting the visible origin for every window.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: the style guard only checks physical margin declarations
- confidence: sure

## A retained preset whose parent is promoted imperatively can wait forever
- where: src/react/useNodeBinding.ts:200 (useNodeBinding)
- scenario: An arrange-locked leaf Panel is rendered, then receives a container prop alongside a newly rendered child. prepareContainer leaves the promotion pending under the lock, and the child deliberately skips the missing-container error. The host later calls store.ensureContainer(parent, strategy, config, { force: true }) while leaving the arrange lock in place. The waiting child did not subscribe to container.added, and the no-capability preparation branch no longer runs once the capability exists, so the child remains unregistered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only recovery waiters listen for imperative parent readiness
- confidence: sure

## A retained child explicitly parented to a closing zone is destroyed instead of rehomed
- where: src/react/useNodeBinding.ts:284 (useNodeBinding)
- scenario: A host renders a Zone with rehome pointing at a surviving zone and a separate, still-mounted Panel with parentId set to the closing zone. Removing only the Zone adds that Panel to DESTROY_BEFORE_REHOME. Its store node dies and its binding tries to recover against the missing zone, although the panel's JSX survived and the rehome destination was available.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: declared store parent is used as a proxy for JSX teardown
- confidence: sure

## A workspace's normal root positioning rule can disable zoom
- where: src/react/styles.css:185 (zoomed workspace root rule)
- scenario: A host positions a right sidebar with a later stylesheet rule such as `.shell .shell-sidebar { position: relative }`, so custom sidebar content can anchor to it. On zoom that selector ties the library selector in specificity and wins. WorkspaceRoot supplies the zoom dimensions and offsets inline, but relies on the stylesheet for absolute positioning. The sidebar remains a flex item in the normal layout and its zoom offsets are applied from its normal slot.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: line
- cause: the zoom positioning invariant has only stylesheet precedence
- confidence: sure

## A turned placement silently drops its collapse clipping
- where: src/react/useContainerLayout.ts:436 (placedPaneStyle)
- scenario: A registered consumer strategy lays out an empty rotated container at a small collapse extent and returns both `turn` and `collapsed: true` on its placement. The regular Container and preset wrappers draw the turned box, but its full-size chrome can paint and receive pointer hits outside the collapsed box. The same collapse flag clips the unturned path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: collapsedStyle is applied only in the unturned branch
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 6 findings, files read: 8 -->
