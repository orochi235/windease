## Escape leaves the keyboard hide gesture's original sizes captured before overshoot
- where: src/react/AffordanceHandle.tsx:563 (AffordanceHandle.onKeyDown)
- scenario: In a strip with overshoot set to hide, focus a seam and resize it a few arrow steps within its range. Press Escape while the seam is still away from its clamp, then push the same focused seam past the clamp and confirm the hide. Escape skipped cancellation because nothing was armed and overshoot was zero, even though the keyboard gesture was active and had captured and written pane sizes. The hide restores sizes from before the first resize instead of the sizes at the start of the new attempt.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Escape checks overshoot instead of the gesture's active state
- confidence: sure

## Changing a seam's bury action leaves a keyboard confirmation armed for the old action
- where: src/react/AffordanceHandle.tsx:378 (AffordanceHandle)
- scenario: With focus on a strip seam configured with overshoot hide, push it to the clamp and arm the hide with arrow keys. While it stays at that clamp, update the strip config to overshoot destroy. The victim and endpoint checks still pass and the live region still instructs the user to confirm the hide. Enter consumes the key but silently refuses in the commit callback because the action no longer matches. The action change should disarm the gesture and clear its confirmation prompt immediately.
- evidence: read
- severity: low
- fix:
- size: line
- cause: armed-state revalidation omits bury action
- confidence: sure

## A container without chrome silently drops pane-owned controls
- where: src/react/Container.tsx:890 (StoreContainer)
- scenario: Render a desktop Container with an overlay drawing the windows from its layout snapshot and affordances={true}, omitting the optional chrome prop. The desktop strategy returns title bands and window controls, but chromeChildren and renderedPlacements are empty. presetAffordances removes every pane-owned affordance, including for windows the overlay draws. Both the default and custom affordance renderer paths lose those affordances even though the caller explicitly enabled them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affordance eligibility depends on the presence of default pane chrome
- confidence: sure

## A flow split preview can paint behind the pane it should shade
- where: src/react/Container.tsx:765 (StoreContainer)
- scenario: Use a flow container with splitOnDrop and give a pane z-index: 2 in the consumer's stylesheet, for example a positioned card that overlaps its neighbor. With no store paint ranks or raise mode, flowPaintDepth returns undefined and the pane wrapper leaves z-index to CSS. FlowSplitPreview assigns its shade z-index: 0 anyway. The drop resolves to a split but the opaque target hides the shade that should appear on its prospective half.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flow split shade ignores the pane's computed stacking level
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
