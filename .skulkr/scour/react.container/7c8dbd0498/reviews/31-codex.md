## Suspense leaves a pressed affordance holding an already cancelled gesture

- where: src/react/AffordanceHandle.tsx:550 (AffordanceHandle)
- scenario: Press a gutter, then show a Suspense fallback around its container while the pointer is still held. The layout cleanup in useGesture cancels the gesture, but the passive cleanup here does not run when Suspense hides the subtree. Pointer state, fallback window listeners if capture was unavailable, and the host's resizing flag can survive the hide. On reveal the old press can dispatch again or reject the next press if its release was missed. Hiding should end the press and release its resources.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: pointer cleanup has a different effect lifetime from gesture cleanup
- confidence: sure

## A resize remains active after a move callback throws

- where: src/react/AffordanceHandle.tsx:406 (movePointer)
- scenario: A controlled pane's onPlacementChange throws when a pointer move attempts to write a new size. The move has already advanced last.current and leaves the pointer capture, active resize flag, and gesture alive. The next move can dispatch another write, and a later release can commit an earlier armed bury. Release already uses finally to cancel on a failed final sample. A failed earlier sample should also end the press without committing a bury.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: movement dispatch lacks the failure cleanup used on release
- confidence: likely

## Same-named chrome handlers can inherit each other's hooks or throw

- where: src/react/NodeRenderer.tsx:44 (resolveChrome)
- scenario: Two modules each export a function named renderPanel. A consumer switches the panel slot from one to the other while the node stays visible. If the first handler uses one state hook and the second uses two, ChromeSlot keeps the same key and React throws for the changed hook count. Even with matching counts the second receives the first handler's state. Named handlers need a way to switch identity without sacrificing the documented stable inline render slot.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: design
- cause: function names are used as hook ownership identity
- confidence: sure

## A container renders controls for panes its chrome map omits

- where: src/react/Container.tsx:856 (StoreContainer)
- scenario: Use desktop layout with drag and close controls, enable affordances, and supply chrome for editor nodes only. A visible store child of another kind has no pane wrapper, but its title-band handle and close button still appear in the pointer and tab order and can move the invisible child or request its closure. The same issue leaves laid-out controls over a locally dragged pane while its preview wrapper is inert. Child-owned controls should follow the pane that owns them.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: unfiltered strategy affordances render independently of the drawn panes
- confidence: sure

## Raised panes and their controls use different depths

- where: src/react/Container.tsx:856 (StoreContainer)
- scenario: Enable raise and affordances for a strategy with overlapping panes at the same depth and a child-owned title-band affordance for each. The pane renderer allocates a separate depth per pane, but both handles use the upper depth for the shared layer. A covered pane's title band can intercept a press on the visible pane. Preset hosts already map child-owned controls to their own pane's depth. Fractional depths can also get out of sync without raise because the pane depths are remapped while affordance depths are left in strategy units.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: paint depth is converted per pane and per affordance layer using different rules
- confidence: sure

## Fresh drop hit tests can disagree with the raised CSS paint order

- where: src/react/Container.tsx:509 (readRenderedBaseLayout)
- scenario: Overlap two panes at the same strategy z in a container with raise, splitOnDrop enabled, and a custom drop intent that picks the highest z. In ordinary hover the callback receives measured CSS depths, which distinguish the raised pane from the lower pane. Once an accepted preview displaces the panes, the callback sees reconstructed base rectangles with both original z values. The same point can resolve to another pane while the preview is active. The reconstructed base should preserve the ordering of the base DOM.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/SplitPreview.tsx
- size: function
- cause: base hit-test rectangles omit the effective CSS depths
- confidence: sure

## Registry order does not follow shells rendered in an open shadow root

- where: src/react/ParentContext.tsx:93 (compareOrder)
- scenario: Portal a preset's keyed children into an open shadow root on a descendant element of the preset, then reorder those keyed children in JSX. The preset shell contains the shadow host, but ordinary contains does not cross into its shadow root, and the observer on the shell cannot see mutations there. Once the shell is bound, snapshot also skips the render-observation fallback. The children keep their old registry order and a preset reconciling childOrder from it does not follow the rendered order.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: design
- cause: bound registry only observes and compares the light DOM
- confidence: sure

## The final pointer sample animates when a strategy moves panes through state

- where: src/react/AffordanceHandle.tsx:196 (dispatch)
- scenario: Drag a floating pane and release at a position beyond the last delivered pointermove. The handler applies that final sample through floatingStrategy.reduce, which changes container state alone. The host reports no config or placement write, so release passes false for finalResize and the last movement can ease over settleMs after resizing is cleared. The final sample should stay under the same settle suppression as moves taken while holding the handle.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts, src/react/useContainerLayout.ts
- size: function
- cause: the resize result omits state-only placement changes
- confidence: sure

## A keyboard hide can restore a replaced sibling's old size onto its replacement

- where: src/react/AffordanceHandle.tsx:612 (onKeyDown)
- scenario: Start a keyboard resize on an overshoot-hide strip, then replace the non-victim pane in the store with a new pane of the same ID and a different size in one update. Keep focus on the unchanged seam, press arrows until the other pane arms, then press Enter. The keyboard path reuses the capture taken before the replacement, and the subsequent resize adds the replacement's ID to the written set. Hiding restores the original pane's size onto the replacement. Keyboard capture should be invalidated when the participating pane identities change, as a held pointer press is.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: keyboard capture tracks the victim identity only once armed
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 9 findings, files read: 6 -->
