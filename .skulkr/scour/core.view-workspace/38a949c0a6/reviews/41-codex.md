## Core trace initialization reads browser storage at import time
- where: src/trace.ts:134 (readInitialConfig)
- scenario: Import the core store in a browser without WINDEASE_TRACE → the import reads window-backed localStorage before the caller uses any tracing API. Core initialization should stay independent of DOM APIs, with browser configuration handled in an adapter.
- evidence: read
- severity: low
- fix: CLAUDE.md
- size: design
- cause: browser discovery lives in the core trace initializer
- confidence: sure

## A seam vanishes when its two visible clips meet exactly at the shared edge
- where: src/workspace.ts:406 (workspaceAffordanceClip)
- scenario: Put two 200px roots edge to edge in adjacent overflow-hidden frames, each exposing its entire root. Their clips meet at x=200 → the zero-gap branch returns a zero-width intersection, so the 4px resize handle disappears. Both facing edges are exposed and the handle should straddle them.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: line
- cause: the clip bridge excludes touching nonzero panes
- confidence: sure

## A seam ID can address the wrong axis
- where: src/workspace.ts:81 (seamId)
- scenario: Declare horizontal and vertical resize seams for the same two roots in a corner layout where their measurements overlap on both axes → both affordances get the same ID, and dispatch on the vertical handle resolves the first horizontal seam and ignores the vertical delta. Each emitted handle should dispatch to its own seam.
- evidence: read
- severity: low
- fix: src/workspace.test.ts, src/react/Workspace.tsx
- size: design
- cause: seam identity contains endpoints only
- confidence: sure

## Rendered sidebar sizes can exhaust a shared center's minimum
- where: src/workspace.ts:631 (arrangeWorkspace)
- scenario: Measure three horizontal roots at widths 200/400/200, with each outer root sized by its seam and a 200px minimum on the flexible center. Apply saved widths of 350 to both sidebars before remeasurement → arrange returns both at 350 because each independently sees 200px of spare center space. The two writes have only 200px of spare space between them, so the center gets 100px if the host lets it take the remainder.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: design
- cause: arrangement clamps sidebars against independent pair budgets
- confidence: sure

## Nested preserved 3D rotations lose their cross-axis effect in pointer mapping
- where: src/view-dom.ts:256 (linearTransform)
- scenario: Put a layout box with `rotateX(45deg)` inside a `transform-style: preserve-3d` ancestor with `rotateY(45deg)`. Moving down the box's local y axis changes both screen coordinates → composition drops the depth component before the ancestor can rotate it into screen x, so the inverse mapping reports a false horizontal pointer movement. The combined transform should be projected after composition.
- evidence: read
- severity: low
- fix: src/react/view-dom.test.ts
- size: function
- cause: each ancestor matrix is flattened independently
- confidence: sure

## Store-state capture throws on valid runtime metadata
- where: src/test-utils/store-state.ts:27 (captureStoreState)
- scenario: Use `store.setMeta(id, { onOpen: () => openEditor(id) })` in an in-memory store and capture its state before a rollback assertion → capture calls `serialize`, whose structured clone throws on the callback. The store API accepts arbitrary metadata for runtime use, and the comparison helper should capture it without requiring that the store be persistable.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.test.ts
- size: function
- cause: internal state comparison depends on snapshot serialization
- confidence: sure

## Files read

src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 6 findings, files read: 7 -->
