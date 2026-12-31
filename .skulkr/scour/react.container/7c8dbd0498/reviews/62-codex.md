## An unbounded scroll-strip separator exposes an implicit maximum of 100
- where: src/react/AffordanceHandle.tsx:1040 (AffordanceHandle)
- scenario: Render affordances for a horizontal strip with `overflowMode: 'scroll'` and a 240px pane without a maximum size. The strategy reports 240 and an infinite upper bound. The separator exposes `aria-valuenow="240"` but omits `aria-valuemax`, which gives a focusable ARIA separator a default maximum of 100. Its accessible current value is outside the advertised range even though it can still grow.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: finite ARIA default for an unbounded layout range
- confidence: sure

## A throttled workspace drops keyboard overshoot before the floor is published
- where: src/react/AffordanceHandle.tsx:562 (AffordanceHandle.advanceBury)
- scenario: In a workspace with `overshoot: 'hide'`, a 120px sidebar floor and a published width of 140px, hold ArrowLeft with an 8px step. If a store notification window spans six repeats, truth reaches 120px and the keys ask for 28px more travel, enough to cross the default 24px threshold. Each key still subtracts the same published 20px of available travel, so none contributes overshoot. Enter leaves the sidebar visible. Pointer samples have a workspace-specific pending position, but the keyboard path excludes it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard bury counts travel against stale published bounds
- confidence: sure

## Upgrading a mounted pane wrapper can leave the registry blind to its shadow tree
- where: src/react/ParentContext.tsx:333 (useChildRegistry.bind)
- scenario: Render panes as light-DOM children of a custom-element wrapper inside a zone, then lazy-load its definition. On upgrade it attaches an open shadow root with named slots in the opposite order, or with no slot for one pane. The registry subscribed before the wrapper had a shadow root. Attaching the root does not produce a child-list mutation on the wrapper, and the new root's slotchange events do not cross the shadow boundary. Without another qualifying update, the old pane order and drawn membership stick.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: observer discovery depends on mutations visible from already known roots
- confidence: likely

## Keyboard movement skips the desktop's configured raise-on-interaction step
- where: src/react/AffordanceHandle.tsx:886 (AffordanceHandle.onKeyDown)
- scenario: Enable `raise: 'click'` on an overlapping desktop. Tab to the exposed title handle of a lower window and move it under a higher window with an arrow. Pointer manipulation of the same handle raises the window before moving it, while the key path dispatches without raising. With the repository's `uncoveredDesktopStrategy`, the focused handle disappears as soon as it is covered and keyboard movement stops. DesktopControls and DesktopOverlap supply an ancestor `raiseOnMoveKey` handler to keep this sequence working.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raise-on-press exists only on the pointer path
- confidence: sure

## A separator still resizes after the host claims its key event
- where: src/react/AffordanceHandle.tsx:887 (AffordanceHandle.onKeyDown)
- scenario: Wrap an affordance-enabled container in a React element whose `onKeyDownCapture` handles Control+ArrowRight as an application shortcut and calls `preventDefault()`. With focus on a horizontal separator, the shortcut runs and the separator still changes pane sizes. The handler checks the key name without honoring the cancellation, unlike the focus navigation handler.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyboard handler ignores defaultPrevented
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
