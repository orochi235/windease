## Holding Enter repeatedly activates a click affordance
- where: src/react/affordances.tsx:678 (ClickAffordance)
- scenario: Hold Enter on a focused desktop zoom control. The browser synthesizes clicks for repeated Enter keydowns. The handler skips updating the held binding on repeat but leaves native activation enabled, so every repeat dispatches the click and the window can toggle between zoomed and restored multiple times during one press.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: line
- cause: repeated keydowns leave native activation enabled
- confidence: sure

## A fitted Container still takes up space when styled with display none
- where: src/react/container/store.tsx:278 (StoreContainer)
- scenario: Put a fitted Container with a fixed viewport in a flex column and toggle its style.display to 'none'. The pane box disappears, but the fit frame still has its own width and height and occupies the flex slot. The same style removes the Container from layout when fit is off.
- evidence: read
- severity: medium
- fix: src/react/container-layout/styles.ts, src/react/container/store.tsx
- size: function
- cause: display is applied inside the box that owns the layout footprint
- confidence: sure

## Element split previews disappear in an overlay-painted placed Container
- where: src/react/container/store.tsx:483 (StoreContainer)
- scenario: Draw the panes from an overlay callback without chrome, supply the pane elements for hit testing, and use splitOnDrop with splitPreview="element". The accepted split has a target placement and a calculated shade style, but ids has no chrome children and element mode adds no preview source. The shade only renders inside ids.map, so the promised split indicator never appears.
- evidence: read
- severity: medium
- fix: src/react/container/store.tsx
- size: function
- cause: placed shade rendering requires a library-rendered pane wrapper
- confidence: sure

## Workspace handles keep stale clipping after an attribute-driven inset changes
- where: src/react/Workspace.tsx:392 (Workspace)
- scenario: A WorkspaceRoot uses CSS such as .pane[data-covered] { clip-path: inset(30px 0 0) }. A child or imperative host toggles data-covered on the root while the workspace and root border boxes stay the same. The inset changes immediately, but the attribute is excluded from the workspace observer, leaving the seam active over the newly clipped strip until an unrelated refresh. This uses an inset and needs exact rectangular clipping.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: line
- cause: geometry observer ignores attributes that drive clipping through selectors
- confidence: sure

## Workspace seam limits stay stale when a nested strategy registry changes
- where: src/react/Workspace.tsx:265 (Workspace)
- scenario: Put a StrategyRegistryProvider inside a WorkspaceRoot and replace that provider's strategy under the same ID with one whose limits hook raises the root minimum. Keep the store records and the measured boxes unchanged. The host installs the new registry without publishing a store change, so Workspace keeps the old handle bounds and ARIA range while a dispatch already clamps to the new limit.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/focus/strategy-visibility.ts
- size: function
- cause: workspace subscribes to store changes but its limits depend on mounted host registries
- confidence: sure

## A held custom reveal can switch to a different hidden pane
- where: src/react/affordances.tsx:317 (AffordanceLayer)
- scenario: A custom strategy emits one resize-x reveal affordance with a stable slot ID and a reveal descriptor for the first hidden child, leaving the optional childId and affects fields unset. A custom renderer saves the supplied reveal callback at press time. While it is held, the first child is shown externally and the same slot now offers a second hidden child. The custom key stays the same, and the saved callback invokes the latest reveal handler, showing the second child on release. A held press should expire when its reveal target changes.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: line
- cause: custom binding identity omits the reveal descriptor
- confidence: sure

## Two views sharing a scroller use the same keyboard navigation host
- where: src/react/container-layout/layout.ts:223 (useDropContainerLayout)
- scenario: Mount two Container views of one parent side by side inside a shared scrolling wrapper, using the same scrollRef and separate registries with different navigation hooks. In either pane, FocusProvider walks the event path to find the source host, but the host lookup was registered on the shared wrapper only. Both paths resolve to the last registered host, whose navigate hook can refuse or choose a different neighbor in the first view.
- evidence: read
- severity: medium
- fix: src/react/container-layout/binding.ts, src/react/container-layout/layout.ts
- size: function
- cause: source host identity is keyed by the measurement element instead of the view's own surface
- confidence: sure

## Files read
src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/overflow.ts
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts

<!-- done: 7 findings, files read: 14 -->
