## Shrinking a clamped, move-locked window can move its opposite edge
- where: src/layout/desktop/dispatch.ts:77 (resizeWindow)
- scenario: In a 400px desktop with clamp 'all', give a 200px-wide window saved x=350 and lock.move. It displays at x=200. Drag its east edge 50px left. Dispatch writes w=150 and preserves saved x=350, so the next layout displays at x=250 and the east edge remains at 400. The west edge moved 50px despite the lock, and the east edge did not move.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: design
- cause: clamped origin depends on the resized extent
- confidence: sure

## A horizontal drag can overwrite a saved vertical coordinate when clearing a stale zoom record
- where: src/layout/desktop/dispatch.ts:163 (dispatchDesktop)
- scenario: With drag 'x' and clamp 'all', zoom a window, then restore its size and move it to saved y=400 through patchPlacement, leaving zoomRecord as the API permits. In a 300px viewport the window shows at y=200 if it is 100px high. A horizontal drag clears the inactive record and writes y=200 too. Enlarging the viewport can no longer reveal the saved y=400. The same horizontal drag without a record preserves y=400.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom cleanup bypasses the axis-specific position patch
- confidence: sure

## A grid-backed desktop rejects the preview of an ordinary window it will accept
- where: src/layout/desktop/layout.ts:58 (desktopGeometry)
- scenario: Drag an ordinary sized window into desktopStrategy(gridStrategy). Desktop canAccept explicitly admits it and the wrapper splices it into the draft window layer. Because the window is absent from the icon list, the grid gets no preview and returns no isPreview flag. The wrapper returns the projected window placement with accepted=false, so Container skips its accepted layout-preview treatment even though the drop is accepted.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: desktop preview status depends solely on the icon layer
- confidence: sure

## A depth toggle moves implicitly positioned windows on both axes
- where: src/layout/desktop/dispatch.ts:123 (dispatchDesktop)
- scenario: Two unpositioned windows cascade at (0,0) and (24,24). Enable the depth control and lock.move on the front window. Clicking its depth control sends it behind its peer by swapping their order. On the next layout, both windows swap positions too. The depth operation should change stacking while keeping the move-locked window where it was.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: design
- cause: cascade positioning and depth use the same order
- confidence: sure

## Resize-locked windows still lose title controls to invisible resize corners
- where: src/layout/desktop/layout.ts:144 (composeDesktop)
- scenario: Render a 24px-wide, 40px-high window with resizable:true, controls:['minimize'], default 6px edges and lock.resize. Its two 12px top corners take the entire width in the control layout, so the minimize button disappears. The host suppresses both resize corners under the lock, leaving the whole title band unused even though minimize is allowed.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: line
- cause: control spacing counts resize-locked corners
- confidence: sure

## Mirroring a legacy join affordance leaves its victim on the wrong end
- where: src/layout/desktop/mirror.ts:67 (flipAffordance)
- scenario: Wrap an icon strategy that still emits the supported join field with atMin and atMax victims. Set iconFrom:'top-right'. The desktop flips the horizontal seam, delta and bounds, but leaves join.atMin and join.atMax in their original order. Overshooting the mirrored seam can then arm the opposite child from the one that shrinks on screen.
- evidence: read
- severity: medium
- fix: src/layout/desktop/mirror.ts
- size: function
- cause: mirror only transforms the renamed bury field
- confidence: sure

## Clipping desktop overflow changes how the nested grid sizes icons
- where: src/layout/desktop/layout.ts:54 (desktopGeometry)
- scenario: Use desktopStrategy(gridStrategy) with flat config { cols: 2, overflowMode: 'clip' }. In a 100px-wide desktop, an icon with minSize.w=80 occupies an 80px grid track instead of the default 50px track. Desktop's 'clip' leaks into grid's overflowMode, where it is treated as a mode other than 'squeeze' and enables size floors. Setting the desktop overflow reporting policy should leave the grid's default sizing in effect.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/inner-config.ts
- size: design
- cause: flat forwarding reuses an option name with incompatible meanings
- confidence: sure

## A desktop edge list enables resize handles on the icon grid
- where: src/layout/desktop/layout.ts:54 (desktopGeometry)
- scenario: Use desktopStrategy(gridStrategy) with flat { cols: 2, resizable: ['e'] }, a normal window and a disk marked icon:true that can span the second cell. The window gets only its east handle, but the disk also gets a grid resize handle because the desktop's edge list is truthy in the grid's boolean resizable setting. The edge list only describes desktop window edges and cannot express a grid setting.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/inner-config.ts
- size: design
- cause: flat forwarding sends window-only edge lists to a boolean icon option
- confidence: sure

## DesktopConfig rejects the documented raise option in typed literals
- where: src/layout/desktop/config.ts:20 (DesktopConfig)
- scenario: Assign { raise: 'click', drag: true } to a variable declared DesktopConfig. TypeScript rejects the literal because the exported config interface omits raise, although the desktop config spec and store support it.
- evidence: read
- severity: low
- fix: src/layout/desktop/config.ts
- size: line
- cause: public config interface omits a supported key
- confidence: sure

## Desktop depth values differ from the ranks promised for custom renderers
- where: src/layout/desktop/layout.ts:130 (composeDesktop)
- scenario: Put a resize-enabled grid icon below one window. The icon's handle adds a reserved layer, so the first window receives z=2. A sticky strip icon can itself have positive depth. The desktop README tells a 3D host reading z as depth that the first window is at 1 and icons sit at 0.
- evidence: read
- severity: low
- fix: README.md, docs/concepts.md
- size: line
- cause: documentation omits the inner strategy's depth and handle layers
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 10 findings, files read: 8 -->
