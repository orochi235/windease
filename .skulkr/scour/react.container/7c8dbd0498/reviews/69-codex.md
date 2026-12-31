## Pressing a seam again drops the previous completed resize report
- where: src/react/AffordanceHandle.tsx:890 (AffordanceHandle.onPointerDown)
- scenario: A controlled pane applies its proposed size after an asynchronous save. Release the seam, then press it again before the owner writes the first size, and release without moving. The second press calls releasePendingResize and removes the first gesture's answer watcher even though no new proposal replaces it. The owner stores the size but seam.resized never reports it, so the documented completion listener cannot save it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: completed resize watcher tied to the next press
- confidence: sure

## Leaving a desktop corner handle drops its delayed keyboard resize report
- where: src/react/AffordanceHandle.tsx:1090 (AffordanceHandle.onBlur)
- scenario: Resize a controlled desktop window with ArrowRight on its southeast corner, release the key, then Tab away before the placement owner applies the new width. The corner takes the travel path, so the same handoff belongs to both keyMoveLog and the resize report. Blur calls finishKeyMove and releases that handoff. The accepted width reaches the store without the promised seam.resized event.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard position cleanup releases a resize handoff
- confidence: sure

## A keyboard hide misses sizes restored asynchronously by controlled panes
- where: src/react/AffordanceHandle.tsx:1012 (AffordanceHandle.onKeyDown)
- scenario: In a strip with overshoot set to hide, resize a controlled pane to the clamp and let the owner accept the size and the keyup report complete. Arm the hide and press Enter. If the owner applies the original width asynchronously, the single immediate comparison after Enter sees the still-resized width and emits no restoration for that pane. When the original width later reaches the store, subscribers still have the previously reported width.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/layout/seam-bury.ts
- size: design
- cause: keyboard hide compares restoration only at commit time
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 3 findings, files read: 6 -->
