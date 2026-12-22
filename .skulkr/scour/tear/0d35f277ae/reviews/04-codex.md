## A sized float bypasses the pane's resize lock
- where: src/tear/float.ts:111 (floatNode)
- scenario: Float a resize-locked tab with no fixed placement size into a floatingStrategy container and supply the stack body's size. The hook writes the floating marker and state, so assertPlacementPatch sees no size key and the operation overwrites preferredSize. The same request is refused if the tab already has a fixed placement size, since clearing it adds a size key. Both paths should honor the pane's resize permission for the requested extent change.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: only placement keys are checked for resize permission
- confidence: sure

## A mounted but unmeasured host masks the caller's resident measurements
- where: src/tear/float.ts:149 (floatResidents)
- scenario: A caller supplies container dimensions and naturalSizeOf to float into a destination with a matching host that has mounted but has not measured its content-sized residents. The host branch returns undefined for those residents and never consults the caller's measurement. The float hook receives residents without their known sizes and can place or snap against different geometry.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: measurement fallback depends on host presence instead of a measurement
- confidence: sure

## An older floating host can override the active renderer's strategy during a wrap
- where: src/tear/hosts.ts:156 (floatContext)
- scenario: Mount two measured ContainerHosts for one container. Give the first a floating strategy and the second a tiled strategy under the same registry key. The focus/layout resolver uses the most recently attached host, but floatContext skips that host and picks the older floating one. stackNodes or splitInto then captures and docks the pane through the older strategy, which can clear placement fields or update state that the active renderer never wrote.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: hosts are filtered by float capability before selecting the renderer
- confidence: sure

## A headless viewport vanishes when an unmeasured host mounts
- where: src/tear/hosts.ts:143 (floatViewport)
- scenario: Lay out a warped floating container headlessly, attach a matching ContainerHost before its first viewport measurement, then call floatNode without a container override. The remembered headless extent is still current, but focusLayoutInputs hides it as soon as a host exists. With no earlier float, the hook gets no container, so Warp bypasses coordinate inversion and the pane draws away from the requested point.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: an attached host suppresses the headless fallback before it can supply an extent
- confidence: sure

## Wrapping a hidden pane can discard its state-backed floating position
- where: src/tear/wrap.ts:89 (placeFloatSlot)
- scenario: Use the state-only float strategy exercised by src/tear.test.ts, whose layout draws a child only when the state contains its ID and whose float hook supplies place and release without renameChild. Float a pane, hide it, then call stackNodes with that pane as the target. The captured row has no placement for the hidden pane, so the wrapper gets no state-backed position. The old pane's position is released and the new visible stack remains unplaced. The stack should inherit the slot.
- evidence: read
- severity: low
- fix: src/store/replace-slot.ts
- size: function
- cause: the slot fallback locates the incumbent only in the visible row
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts

<!-- done: 5 findings, files read: 7 -->
