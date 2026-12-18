## Switching a measured preset to placed layout leaves its old display mode on the measurement box
- where: src/react/measure.tsx:63 (MeasuredContent)
- scenario: A content-sized Zone starts as a CSS flex or grid flow container and then receives a layout strategy while keeping its content-sizing hints and parent observer. The same div retains the inline `display: inherit` set by its layout effect. Its React style never owned that property in either observing mode, so the switch does not clear it and the measurement box continues inheriting the shell's display instead of using the normal `flow-root` measurement style.
- evidence: read
- severity: medium
- size: function
- cause: imperative display with no reset
- confidence: sure

## A renderer inside closed details can replace a visible renderer's focus geometry
- where: src/react/focus/usePublishGeometry.ts:51 (isConcealed)
- scenario: Mount a second view of the same placed root in the body of a closed `<details>`, after the visible view. The browser suppresses the details body without setting an authored ancestor's computed display to `none` or its visibility to `hidden`. The duplicate claims ownership, publishes a zero root box and overwrites the visible view's child rects or placement exclusions. The DOM focus adapter already treats that details body as invisible, so it can find the visible wrapper for a pane whose reported geometry came from the hidden duplicate.
- evidence: read
- severity: medium
- size: function
- cause: geometry ownership and DOM focus use different visibility checks
- confidence: sure

## Reassigning a pane to another shadow slot leaves the old scroll offset in its geometry
- where: src/react/focus/usePublishGeometry.ts:221 (usePublishGeometry)
- scenario: A host renders a placed pane through a named slot in an open shadow root. The host moves the pane to a different named slot in an equally sized scroller that is already scrolled, by changing the pane's `slot` attribute without updating the layout publisher. The composed traversal would find the new scroll offset, but the observer ignores the attribute and listens for scroll only. Until another refresh, `useGeometrySource().rectOf(id)` still reports the offset from the old slot.
- evidence: read
- severity: low
- size: function
- cause: slot assignment changes do not schedule a geometry refresh
- confidence: sure

## In-place snapshot restore disconnects measurement for a mounted declarative pane
- where: src/react/measure.tsx:70 (MeasuredContent)
- scenario: Serialize a mounted Zone with a declarative content-sized Panel and restore it with `deserialize(store, snapshot)` while the same JSX remains mounted. Hydration unregisters and recreates the node, and the attached parent host releases the old observer on unregister. The declarative shell omits `lifecycle` when calling `MeasuredContent`, so the retained measurement box keeps the same effect dependencies and never observes the replacement. The pane uses its fallback size and stops responding to changes in content until something rebinds the observer.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx
- size: line
- cause: node replacement identity omitted from the measurement binding
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 4 findings, files read: 5 -->
